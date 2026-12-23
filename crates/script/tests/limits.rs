//! What the host refuses a pack: running forever, eating memory, randomness and
//! time from outside, and changing the game from a hook that only describes it.
//! And what it reports: a pack's errors with their stack, and its rejections.

use std::time::{Duration, Instant};

use opentabletop_engine::{Action, Error, Room, RoomConfig, Rules, Verdict};
use opentabletop_script::{Limits, LoadError, Pack};

const MANIFEST: &str = r##"{
  "id": "org.tabletop.limits", "name": "Limits", "version": "0.0.0", "sdk": 0,
  "seats": [{"id": "a", "name": "A", "color": "#f00", "side": 0}],
  "assets": {},
  "prototypes": {"token": {"appearance": {"shape": "token", "diameter": 2, "height": 0.5}}},
  "zones": {"table": {"kind": "area", "at": [0, 0], "size": [20, 10]}},
  "objects": [{"proto": "token", "at": {"zone": "table"}}]
}"##;

/// A pack as the bundler would write it, with these rules.
fn source(rules: &str) -> String {
    format!("var pack = {{ default: {{ manifest: {MANIFEST}, rules: {rules} }} }};")
}

fn limits() -> Limits {
    Limits {
        memory: 16 << 20,
        load: Duration::from_millis(500),
        hook: Duration::from_millis(100),
        view: Duration::from_millis(100),
        bot: Duration::from_millis(50),
    }
}

fn room(rules: &str) -> Result<Room, Error> {
    let pack = Pack::load(&source(rules), limits()).unwrap();
    let rules = pack.rules.map(|r| Box::new(r) as Box<dyn Rules>);
    Room::new(pack.manifest, rules, RoomConfig::default())
}

fn press(room: &mut Room) -> Result<Verdict, Error> {
    room.act(
        "a",
        Action::Button {
            button: "go".into(),
        },
    )
}

/// Rules whose `handle` runs `body`, with a "go" button to press.
fn handling(body: &str) -> String {
    format!(
        r#"{{
          setup: () => ({{ n: 0 }}),
          handle(intent, ctx) {{ {body} }},
          ui: () => [{{ id: "p", place: "bottom", body: [{{ kind: "button", id: "go", label: "Go" }}] }}],
        }}"#
    )
}

fn hook_error(e: Error) -> String {
    match e {
        Error::Hook { message, .. } => message,
        e => panic!("not a hook error: {e}"),
    }
}

#[test]
fn a_hook_that_runs_forever_is_stopped_and_rolled_back() {
    let mut room = room(&handling("ctx.state.n = 1; for (;;) {}")).unwrap();
    let t = Instant::now();
    let message = hook_error(press(&mut room).unwrap_err());
    assert!(message.contains("took longer than 100 ms"), "{message}");
    assert!(t.elapsed() < Duration::from_secs(2));
    assert_eq!(room.state()["n"], 0, "rolled back");
    // The runtime still works afterwards.
    let mut room2 = room;
    assert!(hook_error(press(&mut room2).unwrap_err()).contains("took longer"));
}

#[test]
fn a_view_hook_that_runs_forever_is_stopped() {
    let room = room("{ setup: () => ({}), status() { for (;;) {} } }").unwrap();
    let message = hook_error(room.status(Some("a")).unwrap_err());
    assert!(message.contains("took longer"), "{message}");
}

#[test]
fn loading_a_pack_that_never_finishes_fails() {
    let js = format!("for (;;) {{}}\n{}", source("{ setup: () => ({}) }"));
    let Err(LoadError::Script(message)) = Pack::load(&js, limits()) else {
        panic!("loaded")
    };
    assert!(message.contains("took longer"), "{message}");
}

#[test]
fn a_hook_that_eats_memory_fails_and_the_room_carries_on() {
    let mut room = room_of(
        r#"{
          setup: () => ({ n: 0 }),
          handle(intent, ctx) {
            ctx.state.n++;
            if (intent.button === "eat") { const a = []; for (;;) a.push(new Array(1e5).fill(1)); }
          },
          ui: () => [{ id: "p", place: "bottom", body: [
            { kind: "button", id: "eat", label: "Eat" }, { kind: "button", id: "go", label: "Go" },
          ] }],
        }"#,
    );
    let eat = room.act(
        "a",
        Action::Button {
            button: "eat".into(),
        },
    );
    let message = hook_error(eat.unwrap_err());
    assert!(message.contains("out of memory"), "{message}");
    assert_eq!(room.state()["n"], 0);
    // The garbage is collectable: the next press works.
    assert_eq!(press(&mut room).unwrap(), Verdict::Accepted);
    assert_eq!(room.state()["n"], 1);
}

#[test]
fn randomness_and_time_only_come_from_the_context() {
    for (body, hint) in [
        ("Math.random()", "use ctx.random"),
        ("Date.now()", "use ctx.now"),
        ("new Date()", "use ctx.now"),
        ("Date()", "use ctx.now"),
    ] {
        let mut room = room(&handling(body)).unwrap();
        let message = hook_error(press(&mut room).unwrap_err());
        assert!(message.contains(hint), "{body}: {message}");
    }
    // A date from a known time is fine.
    let mut room = room(&handling("ctx.state.y = new Date(0).getUTCFullYear();")).unwrap();
    assert_eq!(press(&mut room).unwrap(), Verdict::Accepted);
    assert_eq!(room.state()["y"], 1970);
}

#[test]
fn hooks_that_describe_the_game_cannot_change_it() {
    let room = room(
        r#"{ setup: () => ({}), status(seat, ctx) {
            ctx.table.move(ctx.table.objects()[0].id, { zone: "table" }); return "moved";
        } }"#,
    )
    .unwrap();
    let message = hook_error(room.status(Some("a")).unwrap_err());
    assert!(message.contains("not a function"), "{message}");

    // Nor by calling the host behind the context's back: it is gone.
    let room = room_of("{ setup: () => ({}), status: () => typeof __host }");
    assert_eq!(room.status(Some("a")).unwrap(), "undefined");
}

fn room_of(rules: &str) -> Room {
    room(rules).unwrap()
}

#[test]
fn setup_cannot_end_the_game_or_log() {
    // The SDK's setup context has no `end`; a pack can't reach one either.
    let room = room("{ setup(ctx) { ctx.end({ winners: [], reason: 'x' }); return {}; } }");
    let message = hook_error(room.err().unwrap());
    assert!(message.contains("not a function"), "{message}");
}

#[test]
fn errors_say_where_and_rejections_are_verdicts() {
    let mut room = room(&handling(
        "if (intent.kind === 'button') return ctx.reject('Not now.'); null.x;",
    ))
    .unwrap();
    assert_eq!(
        press(&mut room).unwrap(),
        Verdict::Rejected("Not now.".into())
    );

    let mut room = room_of(&handling("function deep() { null.x; } deep();"));
    let message = hook_error(press(&mut room).unwrap_err());
    assert!(message.starts_with("TypeError"), "{message}");
    assert!(message.contains("at deep (pack.js:"), "{message}");

    // An engine error inside a hook is the pack's bug, with the engine's message.
    let mut room = room_of(&handling("ctx.table.move('o99', { zone: 'table' });"));
    let message = hook_error(press(&mut room).unwrap_err());
    assert!(message.contains("o99"), "{message}");

    // A bad argument is reported, not a crash.
    let mut room = room_of(&handling("ctx.table.move(undefined, { zone: 'table' });"));
    let message = hook_error(press(&mut room).unwrap_err());
    assert!(message.contains("move:"), "{message}");
}

#[test]
fn a_pack_without_rules_is_a_sandbox() {
    let js = format!("var pack = {{ default: {{ manifest: {MANIFEST} }} }};");
    let pack = Pack::load(&js, limits()).unwrap();
    assert!(pack.rules.is_none());
    assert_eq!(pack.manifest.id, "org.tabletop.limits");
}

#[test]
fn a_script_that_isnt_a_pack_is_refused() {
    for js in [
        "var x = 1;",
        "var pack = { default: {} };",
        "syntax error here(",
    ] {
        assert!(Pack::load(js, limits()).is_err(), "{js}");
    }
    let bad = "var pack = { default: { manifest: {} } };";
    assert!(matches!(
        Pack::load(bad, limits()),
        Err(LoadError::Manifest(_))
    ));
}

#[test]
fn a_computer_player_sees_its_seat_draws_its_own_numbers_and_changes_nothing() {
    // Drawing numbers leaves the game's own as they were.
    let rules = r#"{
      setup(ctx) { ctx.setActive("a"); return { n: 0 }; },
      handle(intent, ctx) { ctx.state.n = ctx.random.int(1, 1e9); },
      ui: () => [{ id: "p", place: "bottom", body: [{ kind: "button", id: "go", label: "Go" }] }],
      bot(seat, ctx) { return { kind: "button", button: seat + ctx.random.int(1, 1e9) }; },
    }"#;
    let chosen = |room: &mut Room| match room.bot("a").unwrap() {
        Some(Action::Button { button }) => button,
        other => panic!("{other:?}"),
    };
    let (mut asked, mut left) = (room_of(rules), room_of(rules));
    let (first, second) = (chosen(&mut asked), chosen(&mut asked));
    assert!(first.starts_with('a'));
    assert_ne!(first, second, "its numbers go on");
    assert_eq!(press(&mut asked).unwrap(), Verdict::Accepted);
    assert_eq!(press(&mut left).unwrap(), Verdict::Accepted);
    assert_eq!(
        asked.state(),
        left.state(),
        "the game's numbers are the same"
    );

    // One that takes too long or answers nonsense is an error.
    let active = "setup(ctx) { ctx.setActive('a'); return { n: 0 }; }";
    let bot =
        |body: &str| room_of(&format!("{{ {active}, bot(seat, ctx) {{ {body} }} }}")).bot("a");
    for (body, says) in [
        ("for (;;) {}", "took longer than 50 ms"),
        ("return { kind: 'dance' };", "dance"),
    ] {
        let message = hook_error(bot(body).unwrap_err());
        assert!(message.contains(says), "{body}: {message}");
    }
    // Null is waiting; and no hook, or a seat that isn't active, is no answer.
    assert_eq!(bot("return null;").unwrap(), None);
    assert_eq!(room_of(&format!("{{ {active} }}")).bot("a").unwrap(), None);
    let resting = "{ setup: () => ({}), bot() { throw new Error('asked'); } }";
    assert_eq!(room_of(resting).bot("a").unwrap(), None);
}

#[test]
fn a_computer_player_sees_no_more_than_a_player_in_its_seat() {
    let source = r##"var pack = { default: {
      manifest: {
        id: "org.tabletop.secrets", name: "Secrets", version: "0.0.0", sdk: 0,
        seats: [{ id: "a", name: "A", color: "#f00", side: 0 }, { id: "b", name: "B", color: "#00f", side: 180 }],
        assets: { cards: { kind: "cardSheet", path: "cards.png", cols: 2, rows: 1, back: "back.png" } },
        prototypes: {
          hearts: { appearance: { shape: "card", size: [6, 9], sheet: "cards", index: 0 } },
          spades: { appearance: { shape: "card", size: [6, 9], sheet: "cards", index: 1 } },
        },
        zones: {
          "a-hand": { kind: "hand", owner: "a", at: [0, 20], size: [30, 9] },
          "b-hand": { kind: "hand", owner: "b", at: [0, -20], size: [30, 9] },
        },
        objects: [
          { proto: "hearts", at: { zone: "a-hand" } },
          { proto: "spades", at: { zone: "b-hand" } },
        ],
      },
      rules: {
        setup(ctx) { ctx.setActive(["a", "b"]); return {}; },
        bot: (seat, ctx) => ({ kind: "button", button: JSON.stringify(["a-hand", "b-hand"].map((zone) => ctx.table.objects({ zone }))) }),
      },
    } };"##;
    let pack = Pack::load(source, limits()).unwrap();
    let rules = pack.rules.map(|r| Box::new(r) as Box<dyn Rules>);
    let mut room = Room::new(pack.manifest, rules, RoomConfig::default()).unwrap();
    for (seat, own, other) in [("a", "hearts", "spades"), ("b", "spades", "hearts")] {
        let Some(Action::Button { button: seen }) = room.bot(seat).unwrap() else {
            panic!("no answer");
        };
        assert!(seen.contains(own), "{seat} sees its own card: {seen}");
        assert!(!seen.contains(other), "{seat} sees the other's: {seen}");
    }
}
