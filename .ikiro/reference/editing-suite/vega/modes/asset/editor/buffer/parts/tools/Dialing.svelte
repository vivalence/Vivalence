<script>
  import Dial from "../../kit/Dial.svelte";

  const {
    label,
    min,
    max,
    step,
    value,
    unit = "",
    digits = 0,
    desk = false,
    onback,
    ondraft,
    onrun,
  } = $props();

  let held = $state(null);

  const release = async () => {
    if (held === null) return;
    await onrun(held);
    held = null;
  };
</script>

<div class="dialing" role="group" aria-label={label} onchange={release}>
  <Dial
    {label}
    {min}
    {max}
    {step}
    value={held ?? value}
    {unit}
    {digits}
    {desk}
    {onback}
    oninput={(next) => {
      held = next;
      ondraft(next);
    }}
  />
</div>

<style>
  .dialing {
    flex: 1 1 0;
    min-width: 0;
  }
</style>
