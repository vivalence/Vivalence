FROM viva-probe:m3
COPY files/bundle.js subsystems/paladin/gestalten/belt/bundle.js
COPY files/install.js files/index.js subsystems/paladin/gestalten/commands/registry/
COPY files/probe.js /probe/probe.js
RUN sed -i '1i import { unifiedMergeView } from "npm:@codemirror/merge@6.13.0";\nimport { join } from "jsr:@std/path@1.1.4";\nglobalThis.held = [unifiedMergeView, join];' commons/reader/reader/buffer/Reader.jsx
RUN viva registry/doctor > /dev/null && viva registry/install
