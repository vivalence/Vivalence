FROM viva-probe:m3
COPY files/bundle.js subsystems/paladin/gestalten/belt/bundle.js
COPY files/install.js files/index.js subsystems/paladin/gestalten/commands/registry/
COPY files/tty.probe.js /probe/tty.probe.js
RUN sed -i '1i import { join } from "jsr:@std/path@1.1.4";\nglobalThis.held = [join];' commons/reader/reader/buffer/Reader.jsx
RUN viva registry/doctor > /dev/null && viva registry/install
