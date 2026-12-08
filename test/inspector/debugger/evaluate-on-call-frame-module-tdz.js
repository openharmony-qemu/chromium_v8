// Copyright 2026 the V8 project authors. All rights reserved.
// Use of this source code is governed by a BSD-style license that can be
// found in the LICENSE file.

const {session, contextGroup, Protocol} = InspectorTest.start(
    'Tests that Debugger.evaluateOnCallFrame respects the TDZ of module ' +
    'bindings.');

const moduleName = 'evaluate-on-call-frame-module-tdz.mjs';

// Note: do not obtain the import binding in TDZ via a self-import. On this
// baseline `contextGroup.addModule` does not execute a self-importing module,
// so the test would wait forever for the first pause. The module's own
// bindings below exercise the same SourceTextModule LoadLookupSlot /
// StoreLookupSlot hole checks.
const moduleSource = `
function host(param) {
  globalThis.readParam = () => param;
  debugger;
}
host(1);
debugger;

export let exportedLet = 2;
export const exportedConst = 3;
export class ExportedClass {}
debugger;
`;

async function evaluate(callFrameId, expression) {
  const response =
      await Protocol.Debugger.evaluateOnCallFrame({callFrameId, expression});
  if (response.error) {
    InspectorTest.log(`  ${expression} => error ${response.error.message}`);
    return;
  }
  const {result, exceptionDetails} = response.result;
  if (exceptionDetails) {
    const [message] = exceptionDetails.exception.description.split('\n');
    InspectorTest.log(`  ${expression} => throws ${message}`);
  } else {
    InspectorTest.log(`  ${expression} => ${result.value}`);
  }
}

async function evaluateAllOnPause(title, expressions) {
  const {params: {callFrames: [{callFrameId}]}} =
      await Protocol.Debugger.oncePaused();
  InspectorTest.log(title);
  for (const expression of expressions) {
    await evaluate(callFrameId, expression);
  }
  await Protocol.Debugger.resume();
}

(async function test() {
  await Protocol.Debugger.enable();
  contextGroup.addModule(moduleSource, moduleName);

  await evaluateAllOnPause('Paused in a function, bindings in TDZ:', [
    // Reads.
    'exportedLet',
    'typeof exportedLet',
    'exportedConst',
    'ExportedClass',
    // Writes.
    'exportedLet = 4',
    'exportedConst = 4',
    // The value of an uninitialized binding must not reach other variables.
    'param = exportedLet',
  ]);

  await evaluateAllOnPause('Paused at module top-level, bindings in TDZ:', [
    'exportedLet',
    'exportedLet = 4',
    'readParam()',
  ]);

  await evaluateAllOnPause('Paused at module top-level, initialized:', [
    'exportedLet',
    'exportedConst',
    'typeof ExportedClass',
    'exportedLet = 4',
    'exportedConst = 4',
    'readParam()',
  ]);

  await Protocol.Debugger.disable();
  InspectorTest.completeTest();
})();
