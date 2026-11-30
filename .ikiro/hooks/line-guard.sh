#!/bin/bash
# family:silence — tool calls he was never told about (folds 12-08 ×2, 12-09: 21 lines landed in
# thinking, the longest silent run 11 calls). PreToolUse[*], read off the transcript's tail.
# A step is one assistant message's tool calls. A turn's first step, a batch, or a third step
# in a row opens with a TEXT part: a line that landed in thinking is no line.
# IKIRO_GUARD_MODE=warn → log + allow (calibration); default → deny.
input=$(cat)
transcript=$(jq -r '.transcript_path // empty' <<<"$input")
[ -f "$transcript" ] || exit 0
call=$(jq -r '.tool_use_id // ""' <<<"$input")
session=$(jq -r '.session_id // "nosession"' <<<"$input")
log="$HOME/.claude/projects/-Users-finn-vivalence-code-vivalence/hooks.log"

breach=$(tail -n 400 "$transcript" | jq -rs --arg call "$call" '
  [ .[]
    | select(type == "object" and (.type == "user" or .type == "assistant"))
    | if .type == "user" then
        ( if .isMeta == true or .isCompactSummary == true then empty
          else ( .message.content
            | if type == "string" then { kind: "his" }
              elif (any(.[]?; .type == "tool_result") | not) then { kind: "his" }
              else empty end ) end )
      else
        ( .message.id as $step
          | .message.content[]?
          | if .type == "text" and ((.text // "") | test("\\S")) then { kind: "said" }
            elif .type == "tool_use" then { kind: "call", step: $step, id: .id }
            else empty end )
      end ] as $events
  | reduce $events[] as $event ({ opened: true, silent: 0, step: null, first: null, size: 0 };
      if $event.kind == "his" then { opened: false, silent: 0, step: null, first: null, size: 0 }
      elif $event.kind == "said" then { opened: true, silent: 0, step: null, first: null, size: 0 }
      elif .step == $event.step then .size += 1
      else .silent += 1 | .step = $event.step | .first = $event.id | .size = 1 end)
  | if ($events | any(.kind == "call" and .id == $call)) then . else .silent += 1 | .first = $call | .size = 1 end
  | if .first != $call then empty
    elif (.opened | not) then "a turn opened on a tool call"
    elif .size >= 2 and .silent >= 2 then "a batch of \(.size) ran"
    elif .silent >= 3 then "tool call \(.silent) in a row ran"
    else empty end
' 2>/dev/null)
[ -n "$breach" ] || exit 0

reason="$breach with no line he can read before it (ikiro: no third tool call in a row, no turn's first, no batch). A line that landed in thinking is no line: say it as text, then call."
mode=${IKIRO_GUARD_MODE:-deny}
printf '%s line-guard %s %s\n' "$(date +%s)" "$mode" "$session" >> "$log" 2>/dev/null
if [ "$mode" = "warn" ]; then jq -n --arg reason "line-guard (warn): $reason" '{ hookSpecificOutput: { hookEventName: "PreToolUse", additionalContext: $reason } }'; exit 0; fi
jq -n --arg reason "$reason" '{hookSpecificOutput:{hookEventName:"PreToolUse",permissionDecision:"deny",permissionDecisionReason:$reason}}'
exit 0
