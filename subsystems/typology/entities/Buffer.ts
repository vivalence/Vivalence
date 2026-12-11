import { types, Collection, EntitySchema, EntityRepositoryType, type Opt, type Rel } from "@mikro-orm/core";
import { mime } from "../schematics/scalars/index.js";
import { Vector } from "../prototypes/vector.js";

import { DataRepository, DataEntity, DataSchema } from "./index.ts";
import { ModeEntity } from "./index.ts";
import { ThreadEntity } from "./index.ts";
import { LiteralEntity } from "./index.ts";
import { SymbolEntity } from "./index.ts";
import { TurnEntity, NoteEntity, FileEntity, SurfaceEntity } from "./index.ts";

export enum BufferStatusEnum {
  PENDING = "PENDING",
  ACTIVE = "ACTIVE",
  DONE = "DONE",
  ERROR = "ERROR",
  STALE = "STALE",
}

export class BufferRepository extends DataRepository {
  // every query first, the mint last: a query auto-flushes a pending row, and a row flushed
  // before its index is taken is named for the wrong one.
  async create({ thread, literals, symbols, ...fields }: any) {
    thread ??= fields.turns?.[0] ? (await this.em.findOneOrFail(TurnEntity, fields.turns[0])).thread : null;
    const bound = thread ? await this.em.findOneOrFail(ThreadEntity, thread) : null;
    const buffer = super.create({
      ...fields,
      ...(literals && { literals: await this.em.getRepository(LiteralEntity).findByIdentifiers(literals) }),
      ...(symbols && { symbols: await this.em.getRepository(SymbolEntity).findByIdentifiers(symbols) }),
    });
    bound?.bindBuffer(buffer);
    return buffer;
  }

  async ensure({ thread, ...fields }: any) {
    return (await this.findOne({ thread }, { orderBy: { index: "ASC" } })) ?? (await this.create({ thread, ...fields }));
  }
}

export class BufferEntity extends DataEntity {
  status: BufferStatusEnum & Opt = BufferStatusEnum.PENDING;
  data: any & Opt = {};
  mime: string & Opt = mime.json;
  files = new Collection<FileEntity>(this);
  surfaces = new Collection<SurfaceEntity>(this);
  turns = new Collection<TurnEntity>(this);
  notes = new Collection<NoteEntity>(this);
  index: number & Opt = 0;
  traits: string[] & Opt = [];
  trait: any & Opt = {};

  mode?: Rel<ModeEntity>;
  thread!: Rel<ThreadEntity>;

  literals = new Collection<LiteralEntity>(this);
  symbols = new Collection<SymbolEntity>(this);
  [EntityRepositoryType]?: BufferRepository;
}

export const BufferSchema = new EntitySchema<BufferEntity, DataEntity>({
  class: BufferEntity,
  extends: DataSchema,
  name: "Buffer",
  tableName: "Buffer",
  repository: () => BufferRepository,
  filters: {
    user: {
      cond: (args: any) => ({ thread: { user: args.user } }),
      default: true,
    },
    mode: { cond: (args: any) => (args?.mode ? { mode: args.mode } : {}), default: true, args: false },
    thread: { cond: (args: any) => (args?.thread ? { thread: args.thread } : {}), default: true, args: false },
  },
  properties: {
    status: {
      enum: true,
      items: () => BufferStatusEnum,
      defaultRaw: `'${BufferStatusEnum.PENDING}'`,
    },
    data: { type: types.json, defaultRaw: `'{}'` },
    mime: { type: types.string, default: mime.json, nullable: true },
    files: { kind: "m:n", eager: true, entity: () => FileEntity, owner: true, pivotTable: "buffer_files", joinColumns: ["buffer_id"], inverseJoinColumns: ["file_id"] },
    surfaces: { kind: "m:n", entity: () => SurfaceEntity, owner: true, pivotTable: "buffer_surfaces", joinColumns: ["buffer_id"], inverseJoinColumns: ["surface_id"] },
    turns: { kind: "m:n", entity: () => TurnEntity, owner: true, pivotTable: "buffer_turns", joinColumns: ["buffer_id"], inverseJoinColumns: ["turn_id"] },
    notes: {
      kind: "m:n",
      entity: () => NoteEntity,
      owner: true,
      pivotTable: "buffer_notes",
      joinColumns: ["buffer_id"],
      inverseJoinColumns: ["note_id"],
    },
    index: { type: types.integer, default: 0 },
    traits: { type: types.json, defaultRaw: `'[]'` },
    trait: { type: types.json, defaultRaw: `'{}'` },

    mode: {
      kind: "m:1",
      entity: () => ModeEntity,
      fieldName: "mode",
      nullable: true,
      updateRule: "cascade",
      deleteRule: "set null",
    },

    thread: {
      kind: "m:1",
      entity: () => ThreadEntity,
      fieldName: "thread",
      updateRule: "cascade",
      deleteRule: "cascade",
    },

    literals: {
      kind: "m:n",
      entity: () => LiteralEntity,
      owner: true,
      pivotTable: "buffer_literals",
      joinColumns: ["buffer_entity_id"],
      inverseJoinColumns: ["literal_entity_id"],
    },

    symbols: {
      kind: "m:n",
      entity: () => SymbolEntity,
      owner: true,
      pivotTable: "buffer_symbols",
      joinColumns: ["buffer_entity_id"],
      inverseJoinColumns: ["symbol_entity_id"],
    },
  },
});

const twitch = new Vector().open("/before/buffer/create", async (ctx) => {
  if (ctx.input.entity.traits.includes("LABELED")) return;
  const mode = ctx.input.entity.mode ? await ctx.em.findOne(ModeEntity, ctx.input.entity.mode) : null;
  ctx.input.entity.traits = [...ctx.input.entity.traits, "LABELED"];
  ctx.input.entity.trait = { ...ctx.input.entity.trait, LABELED: { name: `${mode?.slug ?? "home"} #${ctx.input.entity.index}` } };
});
twitch.open("/after/thread/create", async (ctx) => {
  const mode = await ctx.em.findOneOrFail(ModeEntity, ctx.input.entity.mode);
  if (!mode.traits.includes("SURFACED")) return;
  await ctx.em.getRepository(BufferEntity).ensure({ thread: ctx.input.entity.id, mode: mode.id, data: {} });
  await ctx.em.flush();
});

export default {
  type: "buffer",
  schema: BufferSchema,
  entity: BufferEntity,
  repository: BufferRepository,
  twitch,
};
