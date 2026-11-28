import { common } from '@kit.AbilityKit';
import { mindSporeLite } from '@kit.MindSporeLiteKit';

// Loading a MindSpore Lite model shipped in the HAP's rawfile, checked against the one float32 input it must have.

export interface LoadedModel {
  kind: 'ok';
  model: mindSporeLite.Model;
  inputs: mindSporeLite.MSTensor[];
}

// unavailable: no file, or a model with another input; failed: the runtime refused it.
export interface ModelFailure {
  kind: 'unavailable' | 'failed';
  message: string;
}

export type ModelResult = LoadedModel | ModelFailure;

export function errorText(e: Object): string {
  const err = e as Error;
  return err.message !== undefined ? err.message : JSON.stringify(e);
}

export function modelFailure(kind: 'unavailable' | 'failed', message: string): ModelFailure {
  const f: ModelFailure = { kind: kind, message: message };
  return f;
}

export async function loadRawModel(ctx: common.Context, path: string, shape: number[]): Promise<ModelResult> {
  let bytes: Uint8Array;
  try {
    bytes = await ctx.resourceManager.getRawFileContent(path);
  } catch (e) {
    return modelFailure('unavailable', `no ${path}: ${errorText(e as Object)}`);
  }
  try {
    const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer;
    const context: mindSporeLite.Context = { target: ['cpu'], cpu: { threadNum: 2 } };
    const model = await mindSporeLite.loadModelFromBuffer(buf, context);
    const inputs = model.getInputs();
    const got = inputs.length === 1 ? inputs[0].shape.join(',') : '';
    if (got !== shape.join(',') || inputs[0].dtype !== mindSporeLite.DataType.NUMBER_TYPE_FLOAT32) {
      return modelFailure('unavailable', `${path} input is [${got}], expected [${shape.join(',')}]`);
    }
    const r: LoadedModel = { kind: 'ok', model: model, inputs: inputs };
    return r;
  } catch (e) {
    return modelFailure('failed', `load ${path}: ${errorText(e as Object)}`);
  }
}
