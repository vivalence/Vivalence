FROM denoland/deno:alpine

RUN apk add --no-cache \
    bash \
    git \
    jujutsu \
    curl \
    ca-certificates \
    openssh-client \
    libgcc \
    libstdc++ \
    sqlite \
    patch

RUN apk add --no-cache \
    bat \
    ripgrep \
    fd \
    fzf \
    vim \
    micro

RUN apk add --no-cache \
    tmux \
    htop \
    jq \
    ranger

RUN apk add --no-cache \
    docker-cli \
    docker-cli-compose

RUN rm -f /usr/local/lib/libgcc_s.so.1

RUN cat >> /root/.bashrc <<'EOF'
export EDITOR=vim VISUAL=vim
export PATH="/root/.deno/bin:$PATH"
alias e=vim em="emacs -nw"
alias j=jj
alias cat=bat find=fd grep=rg
alias tm=tmux
EOF

WORKDIR /viva/repository

COPY deno.jsonc deno.lock import_map.json ./
COPY systems/runtime/deno.jsonc ./systems/runtime/deno.jsonc
COPY systems/anima/deno.jsonc ./systems/anima/deno.jsonc
COPY systems/ghost/deno.jsonc ./systems/ghost/deno.jsonc
COPY subsystems/typology/deno.jsonc ./subsystems/typology/deno.jsonc
COPY subsystems/paladin/deno.jsonc ./subsystems/paladin/deno.jsonc
COPY subsystems/dapper/deno.jsonc ./subsystems/dapper/deno.jsonc
COPY subsystems/drapes/deno.jsonc ./subsystems/drapes/deno.jsonc
COPY subsystems/sheets/deno.jsonc ./subsystems/sheets/deno.jsonc
COPY documentation/deno.jsonc ./documentation/deno.jsonc

RUN deno install --allow-scripts=npm:better-sqlite3,npm:argon2,npm:svelte-preprocess

COPY systems/ ./systems/
COPY subsystems/ ./subsystems/
COPY commons/ ./commons/

RUN mkdir -p /root/.deno/bin && sh systems/ghost/install.sh /viva/repository

# alt: deno-native global binary (no env-file sourcing, no INIT_CWD)
# RUN deno install -g --config ./deno.jsonc -f -A -n viva ./systems/ghost/mod.js

ENV PATH="/root/.deno/bin:$PATH"
ENV VIVA_REPOSITORY_MOUNT=/viva/repository \
    VIVA_LEDGER_MOUNT=/viva/ledger \
    VIVA_REGISTRY_MOUNT=/viva/ledger/registry

RUN viva ledger/install /viva/ledger && viva registry/tap /viva/repository/commons

ARG VIVA_REGISTRY_TAPS=""
RUN for url in $VIVA_REGISTRY_TAPS; do viva registry/tap "$url"; done && viva registry/doctor && viva registry/install

CMD ["bash"]

# FROM denoland/deno:alpine 

# RUN apk add --no-cache \
#     bash \
#     git \
#     jujutsu \ 
#     curl \
#     ca-certificates \
#     openssh-client \
#     libgcc \
#     libstdc++

# # Build tools (for cargo installs)
# RUN apk add --no-cache \
#     build-base \
#     cargo \
#     rust

# # Core CLI tools (apk available)
# RUN apk add --no-cache \
#     bat \
#     ripgrep \
#     fd \
#     fzf \
#     vim \
#     micro

# # Extended CLI tools (apk available) 
# RUN apk add --no-cache \
#     tmux \
#     htop \
#     jq \
#     ranger

# # RUN apk add --no-cache emacs-nox

# # Container tools
# RUN apk add --no-cache \
#     docker-cli \
#     docker-cli-compose

# # Essential Rust tools
# # ENV PATH="/root/.cargo/bin:${PATH}"

# # RUN cargo install --locked  jj-cli
#     # \ starship zoxide

# # Extended Rust tools
# # RUN cargo install --locked \
# #     eza \
# #     procs \
# #     bottom \
# #     dust

# # Luxury Rust tools  
# # RUN cargo install --locked \
# #     tealdeer \
# #     git-delta \
# #     hexyl \
# #     helix

# # Cleanup build tools
# RUN rm -rf /root/.cargo/registry /root/.cargo/git && \
#     apk del build-base cargo rust

# # Shell configuration
# RUN cat >> /root/.bashrc <<'EOF'
# # eval "$(starship init bash)"
# # eval "$(zoxide init bash)"
# export EDITOR=vim VISUAL=vim
# alias e=vim em="emacs -nw"
# alias j=jj
# alias cat=bat find=fd grep=rg
# alias tm=tmux
# EOF

# # FROM vivalence/foundation:alpine

# WORKDIR /viva/repository

# COPY deno.jsonc import_map.json ./
# COPY systems/ ./systems/
# COPY subsystems/ ./subsystems/
# COPY registry/ ./registry/

# RUN echo 'export * from "./systems/runtime/mod.js";' > deps.js && \
#     echo 'export * from "./systems/shell/mod.js";' >> deps.js

# RUN deno cache --import-map=import_map.json deps.js
# RUN deno task install

# ENV VIVA_REPOSITORY_MOUNT=/viva/repository
# ENV VIVA_REGISTRY_MOUNT=/viva/repository/registry

# # CMD ["tail", "-f", "/dev/null"]
# CMD ["bash"]


# # FROM denoland/deno:alpine

# # WORKDIR /viva/foundation

# # RUN apk add --no-cache \
# #     bash \
# #     git \
# #     jujutsu \ 
# #     curl \
# #     ca-certificates \
# #     openssh-client \
# #     libgcc \
# #     libstdc++

# # # Build tools (for cargo installs)
# # RUN apk add --no-cache \
# #     build-base \
# #     cargo \
# #     rust

# # # Core CLI tools (apk available)
# # RUN apk add --no-cache \
# #     bat \
# #     ripgrep \
# #     fd \
# #     fzf \
# #     vim \
# #     micro

# # # Extended CLI tools (apk available) 
# # RUN apk add --no-cache \
# #     tmux \
# #     htop \
# #     jq \
# #     ranger

# # # RUN apk add --no-cache emacs-nox

# # # Container tools
# # RUN apk add --no-cache \
# #     docker-cli \
# #     docker-cli-compose

# # # Essential Rust tools
# # # ENV PATH="/root/.cargo/bin:${PATH}"

# # # RUN cargo install --locked  jj-cli
# #     # \ starship zoxide

# # # Extended Rust tools
# # # RUN cargo install --locked \
# # #     eza \
# # #     procs \
# # #     bottom \
# # #     dust

# # # Luxury Rust tools  
# # # RUN cargo install --locked \
# # #     tealdeer \
# # #     git-delta \
# # #     hexyl \
# # #     helix

# # # Cleanup build tools
# # RUN rm -rf /root/.cargo/registry /root/.cargo/git && \
# #     apk del build-base cargo rust

# # # Shell configuration
# # RUN cat >> /root/.bashrc <<'EOF'
# # # eval "$(starship init bash)"
# # # eval "$(zoxide init bash)"
# # export EDITOR=vim VISUAL=vim
# # alias e=vim em="emacs -nw"
# # alias j=jj
# # alias cat=bat find=fd grep=rg
# # alias tm=tmux
# # EOF


# # WORKDIR /viva/repository

# # COPY deno.jsonc import_map.json ./
# # COPY systems/ ./systems/
# # COPY subsystems/ ./subsystems/
# # COPY registry/ ./registry/

# # RUN echo 'export * from "./systems/runtime/mod.js";' > deps.js && \
# #     echo 'export * from "./systems/shell/mod.js";' >> deps.js

# # RUN deno cache --import-map=import_map.json deps.js
# # RUN deno task install

# # RUN mkdir /viva/instance
# # RUN mkdir /viva/mountpoint
# # RUN mkdir /viva/registry

# # ENV VIVA_REPOSITORY_MOUNT=/viva/repository

# # # CMD ["tail", "-f", "/dev/null"]

# # CMD ["bash"]

