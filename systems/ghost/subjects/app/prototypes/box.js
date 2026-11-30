import { Keyboard } from "./keyboard.js";
import { Microphone } from "./microphone.js";
import { Speaker } from "./speaker.js";

export class Box {
  drivers = {};
  device = {};

  constructor(app) {
    this.app = app;
    this.device.microphone = new Microphone(this);
    this.device.speaker = new Speaker(this);
    this.device.keyboard = new Keyboard(this);
  }
}
