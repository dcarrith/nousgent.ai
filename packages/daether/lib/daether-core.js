'use strict';

/**
 * ============================================================================
 * @module @daether/core
 * Unified Public Barrel for the Sovereign daether.to Decentralized CDN Engine
 * ============================================================================
 */

const constants = require('./constants');
const wasmEngine = require('./wasm/daether-wasm-engine');
const capsuleEngine = require('./capsule/aeth-capsule');
const discoveryEngine = require('./discovery/slots-and-handles');
const tokenomicsEngine = require('./tokenomics/por-and-rollup');
const storageEngine = require('./storage/sqlite-pack-store');

module.exports = Object.freeze({
  ...constants,
  ...wasmEngine,
  ...capsuleEngine,
  ...discoveryEngine,
  ...tokenomicsEngine,
  ...storageEngine
});
