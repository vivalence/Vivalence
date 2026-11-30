import { Pipe } from "@vivalence/typology";
import * as ghost from "@vivalence/ghost";

class Keyboard {
  out = new Pipe();

  constructor(box) {
    this.box = box;
  }

  type(text) {
    this.out.send(text);
  }
}

const appDie = { bridge: new ghost.app.Bridge(), box: { device: {} } };
appDie.box.device.keyboard = new Keyboard(appDie.box);

appDie.box.device.keyboard.type("nobody taps yet");
console.log(JSON.stringify({ untapped: appDie.bridge.draft }));

const untype = appDie.box.device.keyboard.out.tap((text) =>
  appDie.bridge.$draft.set([appDie.bridge.draft, text].filter(Boolean).join(" ")),
);

appDie.bridge.$draft.set("ciao");
appDie.box.device.keyboard.type("Vado al mercato.");
console.log(JSON.stringify({ tapped: appDie.bridge.draft }));

untype();
appDie.box.device.keyboard.type("after the untap");
console.log(JSON.stringify({ untapped: appDie.bridge.draft }));
console.log(JSON.stringify({ document: typeof document }));
