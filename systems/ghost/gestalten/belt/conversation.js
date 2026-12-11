export const seated = async (terminal) => {
  const children = await terminal.client.runtime.entities.thread.find(
    { parent: terminal.thread.id },
    { orderBy: { createdAt: "ASC" } },
  );
  const directorThread = children.findLast((child) => child.traits.includes("DIRECTED"));
  if (directorThread !== undefined)
    return children.find((child) => child.id === directorThread.trait.DIRECTED.actor);
  const opened = await terminal.mode.conversation.open({ thread: terminal.thread.id });
  return terminal.client.runtime.entities.thread.merge(opened.actorThread);
};
