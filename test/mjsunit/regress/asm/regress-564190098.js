// Copyright 2026 the V8 project authors. All rights reserved.
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

// Flags: --allow-natives-syntax --validate-asm

// eval-created asm.js scripts have an undefined name. They must remain valid
// when registered alongside the URL-aware Wasm script cache and logged.
const source = `(function Module() {
  "use asm";
  function add(x) {
    x = x | 0;
    return (x + 1) | 0;
  }
  return add;
})`;
const modules = [];
const instances = [];
for (let i = 0; i < 3; ++i) {
  const module = eval(source);
  modules.push(module);
  instances.push(module());
  assertTrue(%IsAsmWasmCode(module));
  assertEquals(42, instances[i](41));
}
// Re-instantiating a module must not duplicate its Script registration.
assertEquals(42, modules[0]()(41));
console.profile();
for (const instance of instances) assertEquals(43, instance(42));
console.profileEnd();
