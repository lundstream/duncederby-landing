import type { Cake } from '../half-baked/cake.ts'
import { hostCut, HOST_CUT_BANDS } from '../half-baked/host.ts'

export const opponent = (cake:Cake) => hostCut(cake,
  {excellent:12,near:72,miss:16},
  {...HOST_CUT_BANDS,near:{minDiff:4,maxDiff:12}})

