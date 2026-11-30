export const sourced = async (job) => ({
  file: (await job.entities.file.findOneOrFail({
    path: job.literal.trait.SOURCED.file,
    hash: { $like: `${job.literal.trait.SOURCED.hash}%` },
  })).id,
});
