import { For, Show } from "solid-js";

export const Stickers = (props) => (
  <Show when={props.stickers.length > 0}>
    <div class="atts">
      <For each={props.stickers}>
        {(sticker) => (
          <button class="att" title={`drop · @${sticker.nature}`} onClick={() => props.onDrop(sticker)}>
            {`@${sticker.nature}`}
            <span class="x">✕</span>
          </button>
        )}
      </For>
    </div>
  </Show>
);
