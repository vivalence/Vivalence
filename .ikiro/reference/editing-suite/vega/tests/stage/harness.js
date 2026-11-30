import { Connection, shard, Url } from "@vivalence/typology";

export default async () => {
  window.stage.thrown = [];
  window.stage.dispatched = [];
  window.stage.flying = 0;
  window.stage.notified = 0;
  window.stage.logged = [];
  window.stage.faulted = [];
  const props = await (await fetch("/stage/props")).json();

  const transmit = async (ctx) => {
    if (ctx.request.method === "GET" && ctx.request.body !== undefined && Object.keys(ctx.request.body).length) {
      ctx.request.headers.set("x-viva-input", encodeURIComponent(JSON.stringify(ctx.request.body)));
    }
    await shard.transmitter.fetcher(ctx);
    if (ctx.response.status >= 500) {
      window.stage.thrown.push({ route: ctx.request.url.pathname, status: ctx.response.status, message: ctx.response.body.message });
    }
  };

  const connection = new Connection(new Url(location.origin), shard.transmitter.retry(transmit, { maxRetries: 2 }))
    .use(async (ctx, next) => {
      window.stage.flying += 1;
      try {
        await next();
      } finally {
        window.stage.flying -= 1;
      }
    })
    .use(shard.connection.timeout(8000));

  const called = (branch, path) =>
    new Proxy(() => {}, {
      get: (target, key) => called(branch, `${path}/${String(key).replace(/^\//, "")}`),
      apply: (target, self, [input, options]) => branch.call(path, input, options),
    });

  const repository = (branch) => ({
    find: (where = {}, options = {}) => branch.call("/find", { where, options }),
    findOne: (where = {}, options = {}) => branch.call("/findOne", { where, options }),
    subscribe: (where, callback) =>
      branch.subscribe("/subscribe", (event) => callback(event.op === "delete" ? null : event.entity, event), { body: { where } }),
  });

  const atom = (initial) => {
    let value = initial;
    const listeners = new Set();
    return {
      get value() {
        return value;
      },
      get: () => value,
      set: (next) => {
        value = next;
        window.stage.notified += 1;
        for (const listener of [...listeners]) listener(value);
      },
      listen: (listener) => (listeners.add(listener), () => listeners.delete(listener)),
      subscribe: (listener) => (listener(value), listeners.add(listener), () => listeners.delete(listener)),
    };
  };

  const daemonConnection = connection.branch(`/daemon/${props.daemon}`);
  const daemon = {
    slug: props.daemon,
    connection: daemonConnection,
    call: called(daemonConnection, ""),
    entities: {
      literal: repository(daemonConnection.branch("/entities/literal")),
      symbol: repository(daemonConnection.branch("/entities/symbol")),
      note: repository(daemonConnection.branch("/entities/note")),
    },
    modes: props.modes.map((mode) => {
      const modeConnection = daemonConnection.branch(`/mode/${mode.type}/${mode.slug}`);
      const reference = { absolute: `/daemon/${props.daemon}/mode/${mode.type}/${mode.slug}` };
      return { ...mode, reference, connection: modeConnection, call: called(modeConnection, "") };
    }),
  };

  const $data = atom(props.buffer.data);
  const buffer = {
    id: props.buffer.id,
    mode: { ...daemon.modes.find((mode) => mode.id === props.mode), daemon },
    $data,
    get data() {
      return $data.get();
    },
    set data(value) {
      $data.set(value);
    },
  };

  const buffers = connection.branch("/userspace/entities/buffer");
  buffers.subscribe("/subscribe", (event) => event.entity.id === buffer.id && $data.set(event.entity.data), { body: { where: { id: buffer.id } } });

  const terminal = {
    thread: { ...props.thread, mode: buffer.mode },
    controller: {
      stdout: {
        log: (data) => window.stage.logged.push(data),
        fault: (error) => {
          window.stage.faulted.push(error.message);
          console.error(`[stdout.fault] ${error.message}`);
        },
      },
    },
    client: {
      runtime: {
        remote: new Url(location.origin),
        attached: (path) => `${location.origin}/attached${path}`,
        entities: {
          buffer: {
            updateOne: async (where, data) => {
              const entity = await buffers.call("/updateOne", { where, data });
              if (entity.id === buffer.id) $data.set(entity.data);
              return entity;
            },
          },
          file: repository(connection.branch("/userspace/entities/file")),
        },
      },
    },
    repl: {
      dispatch: async (line) => {
        window.stage.dispatched.push(line);
      },
    },
    legend: { chord: null },
  };

  const skin = {
    kind: "dom",
    get palette() {
      return props.palettes[document.documentElement.dataset.theme];
    },
  };

  return { terminal, buffer, skin };
};
