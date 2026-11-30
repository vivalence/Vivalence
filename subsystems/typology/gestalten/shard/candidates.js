import { Vector } from "../../prototypes/vector.js";
import { v } from "../../schematics/v.js";
import { Found } from "../../schematics/primitives/signatures.js";
import * as steer from "../steer/index.js";

const LIMIT = 50;

const Asked = v.object({ typed: v.string().desc('What is typed so far. Example: "oct"') });

const leaves = (vector, type) =>
  steer.trie.leaves(vector).map((leaf) => ({
    candidate: "signature",
    type,
    reference: `/${leaf.steps.map((step) => step.nature).join("/")}`,
    ...(leaf.steps.at(-1).valence !== undefined && { valence: leaf.steps.at(-1).valence }),
    matched: [],
  }));

export const candidates = new Vector()
  .open(
    {
      nature: "buffer",
      valence: "the buffers of this thread, by index",
      input: Asked,
      output: Found,
    },
    async (ctx) => {
      const held = await ctx.entities.buffer.find({ thread: ctx.thread.id }, { orderBy: { index: "ASC" } });
      return {
        count: held.length,
        candidates: held.map((buffer) => ({
          candidate: "entity",
          type: "buffer",
          id: buffer.id,
          slug: String(buffer.index),
          name: buffer.trait.LABELED.name,
          traits: buffer.traits,
          trait: buffer.trait,
          matched: [],
        })),
      };
    },
  )
  .open(
    {
      nature: "literal",
      valence: "the literals of this daemon, by slug",
      input: Asked,
      output: Found,
    },
    async (ctx) => {
      const [held, count] = await ctx.entities.literal.findAndCount(
        { slug: { $like: `%${ctx.input.typed}%` } },
        { limit: LIMIT, orderBy: { slug: "ASC" } },
      );
      return {
        count,
        candidates: held.map((literal) => ({
          candidate: "entity",
          type: "literal",
          id: literal.id,
          slug: literal.slug,
          traits: literal.traits,
          trait: literal.trait,
          matched: [],
        })),
      };
    },
  )
  .open(
    {
      nature: "symbol",
      valence: "the symbols of this daemon, by slug",
      input: Asked,
      output: Found,
    },
    async (ctx) => {
      const [held, count] = await ctx.entities.symbol.findAndCount(
        { slug: { $like: `%${ctx.input.typed}%` } },
        { limit: LIMIT, orderBy: { slug: "ASC" } },
      );
      return {
        count,
        candidates: held.map((symbol) => ({
          candidate: "entity",
          type: "symbol",
          id: symbol.id,
          slug: symbol.slug,
          traits: symbol.traits,
          trait: symbol.trait,
          matched: [],
        })),
      };
    },
  )
  .open(
    {
      nature: "note",
      valence: "the notes of this daemon, by slug",
      input: Asked,
      output: Found,
    },
    async (ctx) => {
      const [held, count] = await ctx.entities.note.findAndCount(
        { slug: { $like: `%${ctx.input.typed}%` } },
        { limit: LIMIT, orderBy: { slug: "ASC" } },
      );
      return {
        count,
        candidates: held.map((note) => ({ candidate: "entity", type: "note", id: note.id, slug: note.slug, matched: [] })),
      };
    },
  )
  .open(
    {
      nature: "mode",
      valence: "the modes this runtime holds, by type and slug",
      input: Asked,
      output: Found,
    },
    async (ctx) => {
      const held = await ctx.entities.mode.find({}, { orderBy: { type: "ASC", slug: "ASC" } });
      return {
        count: held.length,
        candidates: held.map((mode) => ({
          candidate: "entity",
          type: "mode",
          id: mode.id,
          slug: `${mode.type}/${mode.slug}`,
          traits: mode.traits,
          matched: [],
        })),
      };
    },
  )
  .open(
    {
      nature: "file",
      valence: "the files this thread can read, by path",
      input: Asked,
      output: Found,
    },
    async (ctx) => {
      const [held, count] = await ctx.entities.file.findAndCount(
        { path: { $like: `%${ctx.input.typed}%` } },
        { limit: LIMIT, orderBy: { path: "ASC" } },
      );
      return {
        count,
        candidates: held.map((file) => ({
          candidate: "entity",
          type: "file",
          id: file.id,
          slug: file.path,
          description: file.mime,
          traits: file.traits,
          trait: file.trait,
          matched: [],
        })),
      };
    },
  )
  .open(
    {
      nature: "thread",
      valence: "the threads of this user, the latest first",
      input: Asked,
      output: Found,
    },
    async (ctx) => {
      const held = await ctx.entities.thread.find({}, { orderBy: { updatedAt: "DESC" } });
      return {
        count: held.length,
        candidates: held.map((thread, index) => ({
          candidate: "entity",
          type: "thread",
          id: thread.id,
          slug: String(index),
          ...(thread.trait.LABELED.name !== undefined && { name: thread.trait.LABELED.name }),
          traits: thread.traits,
          trait: thread.trait,
          matched: [],
        })),
      };
    },
  )
  .open(
    {
      nature: "primer",
      valence: "the primers this mode can load",
      input: Asked,
      output: Found,
    },
    (ctx) => {
      const held = leaves(ctx.primer, "primer");
      return { count: held.length, candidates: held };
    },
  )
  .open(
    {
      nature: "tool",
      valence: "the tools this mode arms",
      input: Asked,
      output: Found,
    },
    (ctx) => {
      const held = leaves(ctx.tools, "tool");
      return { count: held.length, candidates: held };
    },
  );
