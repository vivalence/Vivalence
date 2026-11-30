import { Pipe } from "@vivalence/typology";

export class Keyboard {
  out = new Pipe();

  constructor(box) {
    this.box = box;
  }

  type(text) {
    this.out.send(text);
  }
}
