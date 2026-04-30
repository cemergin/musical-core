// Forked from beatforge@86c1b88c92fdd86ac40ee1e1ee88fa3f08765ca2
// See ~/lab/musical-core/CONTRIBUTING.md for sync policy.
//
// Audio core barrel — re-exports the framework-free control plane
// (events/router/audio-graph), shared low-level helpers, and the
// master-bus FX modules. Consumers import:
//
//   import { makeEventBus, makeRouter, gain, createReverb } from 'musical-core/audio';
//
// or pick deeper subpaths if they only need one piece.

export * from './events';
export * from './router';
export * from './audio-graph';
export * from './effects';
export * as machines from './machines/shared';
