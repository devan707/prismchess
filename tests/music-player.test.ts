import { beforeEach, expect, test } from "bun:test";
import { makePlayer } from "../src/audio/player";

/** A stand-in for the browser's audio element, with the clock in our hands. */
let clock = 0;
class Fake {
  src = "";
  loop = false;
  currentTime = 0;
  paused = true;
  ended = false;
  plays = 0;
  loads = 0;
  refuse = false;
  private heard: Record<string, (() => void)[]> = {};
  addEventListener(e: string, f: () => void) {
    (this.heard[e] ??= []).push(f);
  }
  tell(e: string) {
    this.heard[e]?.forEach((f) => f());
  }
  play() {
    this.plays++;
    if (this.refuse) return Promise.reject(new Error("tap first"));
    this.paused = this.ended = false;
    this.tell("playing");
    return Promise.resolve();
  }
  pause() {
    if (this.paused) return;
    this.paused = true;
    this.tell("pause");
  }
  load() {
    this.loads++;
    this.paused = true;
    this.currentTime = 0;
  }
  /** Plays on for this many seconds. */
  run(s: number) {
    for (let i = 0; i < s; i++) {
      clock += 1000;
      if (this.paused) continue;
      this.currentTime++;
      this.tell("timeupdate");
    }
  }
  finish() {
    this.paused = this.ended = true;
    this.tell("pause");
    this.tell("ended");
  }
}
let el: Fake;
let on: boolean;
let player: ReturnType<typeof makePlayer>;
beforeEach(() => {
  clock = 1_000_000;
  on = true;
  el = new Fake();
  player = makePlayer({ tracks: ["one", "two"], element: el as never, wanted: () => on, now: () => clock });
});

test("the first tap that counts starts it", () => {
  el.refuse = true;
  player.check();
  expect(el.paused).toBe(true);
  el.refuse = false;
  player.check();
  expect(el.paused).toBe(false);
});

test("one track follows the other, and then it starts over", () => {
  player.check();
  el.run(116);
  el.finish();
  expect([el.src, el.paused]).toEqual(["two", false]);
  el.run(116);
  el.finish();
  expect([el.src, el.paused]).toEqual(["one", false]);
});

test("the next tap brings it back when another app took the sound", () => {
  player.check();
  el.run(40);
  el.pause();
  player.check();
  expect(el.paused).toBe(true); // that very moment is too soon
  clock += 1500;
  player.check();
  expect([el.paused, el.currentTime]).toEqual([false, 40]);
});

test("taps don't fight a call that is still going", () => {
  player.check();
  let back = 0;
  // Ten minutes of play, a tap every 2 seconds, and the call takes the sound back each time.
  for (let i = 0; i < 300; i++) {
    el.run(1);
    el.pause();
    clock += 1000;
    const before = el.plays;
    player.check();
    back += el.plays - before;
  }
  expect(back).toBeLessThanOrEqual(8);
  clock += 120_000;
  player.check();
  expect(el.paused).toBe(false); // the call is over
});

test("an error or a stuck download fetches the track again, at the same place", () => {
  player.check();
  el.run(30);
  el.tell("error");
  clock += 4000;
  player.check();
  expect([el.loads, el.currentTime, el.paused]).toEqual([1, 30, false]);
  el.run(5);
  clock += 8000; // says it plays, but nothing moves
  player.check();
  expect([el.loads, el.currentTime, el.paused]).toEqual([2, 35, false]);
});

test("music switched off stays off", () => {
  player.check();
  el.run(20);
  on = false;
  player.check();
  const { plays } = el;
  clock += 500_000;
  player.check();
  expect([el.paused, el.plays]).toEqual([true, plays]);
  on = true;
  player.check();
  expect(el.paused).toBe(false); // and comes back at once when switched on
});

test("another game brings its own music, which repeats, from the start", () => {
  const own = ["menagerie"];
  player.check();
  el.run(40);
  player.use(own);
  expect([el.src, el.loop, el.paused]).toEqual(["menagerie", true, false]);
  el.currentTime = 0; // a new file starts over
  el.tell("error");
  clock += 4000;
  player.check();
  expect([el.src, el.currentTime]).toEqual(["menagerie", 0]); // not at the old game's place
  el.run(25);
  player.use(own);
  expect(el.currentTime).toBe(25); // the same game again goes on
});

test("music switched off stays off in another game too", () => {
  player.check();
  on = false;
  player.check();
  player.use(["menagerie"]);
  player.check();
  expect(el.paused).toBe(true);
});

test("a call in one game doesn't keep the next game quiet", () => {
  player.check();
  el.run(2);
  el.pause(); // cut short: it would wait 15 seconds
  player.use(["menagerie"]);
  player.check();
  expect(el.paused).toBe(false);
});

test("leaving a game discards its position and late callbacks cannot restart it", () => {
  player.check();
  el.run(37);
  player.dispose();
  expect([el.paused, el.currentTime]).toEqual([true, 0]);
  const plays = el.plays;
  player.check();
  el.finish();
  player.use(["next"]);
  player.check();
  expect(el.plays).toBe(plays);
});

test("another game starts from the beginning even with the same shared tracks", () => {
  player.check();
  el.run(37);
  player.dispose();
  const next = makePlayer({ tracks: ["one", "two"], element: el as never, wanted: () => on, now: () => clock });
  next.check();
  expect([el.src, el.currentTime, el.paused]).toEqual(["one", 0, false]);
});
