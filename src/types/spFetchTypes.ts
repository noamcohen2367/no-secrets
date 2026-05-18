export type SharepointQueryResult<T> = {
  d: T;
};

export type SharepointQueryResultArray<T> = {
  d: { results: T[] };
};
