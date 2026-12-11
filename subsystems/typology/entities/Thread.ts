import { EntitySchema, Collection, types, type Opt, type Rel } from "@mikro-orm/core";

// import * as object from "../../gestalten/belt/object.js";
import * as belt from "../gestalten/belt/index.js";
import * as object from "../gestalten/belt/object.js";
import { v } from "../schematics/index.js";

import { DataRepository, DataEntity, DataSchema } from "./index.ts";
import { UserEntity } from "./index.ts";
import { ModeEntity } from "./index.ts";
import { IntentEntity } from "./index.ts";
import { BufferEntity } from "./index.ts";
import { TurnEntity } from "./index.ts";
import { FileEntity } from "./index.ts";
import { NoteEntity } from "./index.ts";

export enum ThreadPhaseEnum {
  INERT = "inert", // app/target self-manages; deliberate-empty respected
  MANUAL = "manual", // cursor discipline (auto-focus + advance-on-release); app drives pulls
  CONTINUOUS = "continuous", // manual + pull to keep depth() buffers queued
  ESCORT = "escort", // continuous that returns to the launch buffer when the queue drains
  /** @deprecated legacy phase; retained only so pre-existing Thread rows pass the enum CHECK */
  STREAM = "stream",
}

export class ThreadEntity extends DataEntity {
  // hash 24char: f(id)
  user!: Rel<UserEntity>;
  mode!: Rel<ModeEntity>;

  phase: ThreadPhaseEnum & Opt = ThreadPhaseEnum.MANUAL;
  traits: string[] & Opt = [];
  trait: any & Opt = {};

  parent?: Rel<ThreadEntity>;
  children = new Collection<ThreadEntity>(this);

  buffers = new Collection<BufferEntity>(this);
  turns = new Collection<TurnEntity>(this);
  files = new Collection<FileEntity>(this);
  notes = new Collection<NoteEntity>(this);

  counter: number & Opt = 0; // these two might be candidates for a trait?!

  intent?: Rel<IntentEntity>;

  bindBuffer(buffer: BufferEntity) {
    buffer.thread = this;
    buffer.index = this.counter++;
    return buffer;
  }
}

export const ThreadSchema = new EntitySchema<ThreadEntity, DataEntity>({
  class: ThreadEntity,
  extends: DataSchema,
  tableName: "Thread",
  repository: () => DataRepository,
  filters: {
    user: {
      cond: (args: any) => ({ user: args.user }),
      default: true,
    },
    mode: {
      cond: (args: any) => (args?.mode ? { mode: args.mode } : {}),
      default: true,
      args: false,
    },
  },
  hooks: {
    onLoad: [
      (args: any) => {
        Object.assign(args.entity, belt.traits.heal(args.entity, v.thread.traits));
        if (!args.entity.traits.includes("CONVERSATIONAL")) return;
        const { Conversational } = v.traits;
        const stored = Conversational.cast(args.entity.trait.CONVERSATIONAL);
        args.entity.trait.CONVERSATIONAL = Conversational.cast(Conversational.repair(stored));
      },
      (args: any) => {
        args.entity.trait = belt.traits.cast(args.entity, v.thread.traits);
      },
    ],
    beforeCreate: [
      async (args: any) => {
        const thread = args.entity;
        if (!thread.intent) return;
        const intent =
          typeof thread.intent === "object" && thread.intent.traits
            ? thread.intent
            : await args.em.findOne(IntentEntity, thread.intent);
        if (!intent?.traits) return;
        thread.traits = [...intent.traits];
        thread.trait = object.merge(intent.trait, thread.trait);

        // labeled trait
      },
      (args: any) => {
        args.entity.trait = belt.traits.cast(args.entity, v.thread.traits);
      },
    ],
    beforeUpdate: [
      (args: any) => {
        args.entity.trait = belt.traits.cast(args.entity, v.thread.traits);
      },
    ],
  },
  properties: {
    user: {
      kind: "m:1",
      entity: () => UserEntity,
      fieldName: "user",
      updateRule: "cascade",
      deleteRule: "cascade",
    },

    mode: {
      kind: "m:1",
      entity: () => ModeEntity,
      fieldName: "mode",
      nullable: true,
      updateRule: "cascade",
      deleteRule: "set null",
    },

    intent: {
      kind: "m:1",
      entity: () => IntentEntity,
      fieldName: "intent",
      nullable: true,
    },

    phase: {
      type: types.string,
      defaultRaw: `'${ThreadPhaseEnum.MANUAL}'`,
      enum: true,
      items: () => ThreadPhaseEnum,
    },

    traits: { type: types.json, defaultRaw: `'[]'` },

    trait: { type: types.json },

    counter: { type: types.integer },

    buffers: {
      kind: "1:m",
      entity: () => BufferEntity,
      mappedBy: (buffer) => buffer.thread,
    },

    turns: {
      kind: "1:m",
      entity: () => TurnEntity,
      mappedBy: (turn) => turn.thread,
    },

    files: {
      kind: "m:n",
      entity: () => FileEntity,
      owner: true,
      pivotTable: "thread_files",
      joinColumns: ["thread_id"],
      inverseJoinColumns: ["file_id"],
    },

    notes: {
      kind: "m:n",
      entity: () => NoteEntity,
      owner: true,
      pivotTable: "thread_notes",
      joinColumns: ["thread_id"],
      inverseJoinColumns: ["note_id"],
    },

    parent: {
      kind: "m:1",
      entity: () => ThreadEntity,
      fieldName: "parent",
      nullable: true,
      deleteRule: "cascade",
    },

    children: {
      kind: "1:m",
      entity: () => ThreadEntity,
      mappedBy: (thread) => thread.parent,
    },
  },
});

export default {
  type: "thread",
  schema: ThreadSchema,
  entity: ThreadEntity,
};
