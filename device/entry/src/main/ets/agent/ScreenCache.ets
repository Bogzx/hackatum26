import { AccessibilityElement } from '@kit.AccessibilityKit';
import { RawNode } from 'blindfold_core';

// The last observed screen: node ids handed to the planner map back to live elements here. Shared by the
// ScreenReader (writes) and the ActionPerformer (reads); ids are valid until the next observe.
//
// Every observation gets a generation. Starting one empties the cache, and only the newest observation that has
// not been abandoned (timed out) may publish, so a read that is superseded or timed out but still running can
// never replace the screen the planner was given.
export class ScreenCache {
  app: string = '';
  nodes: RawNode[] = [];
  private elements: Map<number, AccessibilityElement> = new Map<number, AccessibilityElement>();
  private componentIds: Map<number, number> = new Map<number, number>();
  screenBounds: number[] = [];
  // The generation of the screen held now, 0 when none.
  generation: number = 0;
  private newest: number = 0;

  // Starts an observation: returns its generation and drops the screen held so far.
  begin(): number {
    this.newest++;
    this.set(0, '', [], new Map<number, AccessibilityElement>(), new Map<number, number>(), []);
    return this.newest;
  }

  // The observation of this generation will not publish (it timed out).
  abandon(generation: number): void {
    if (generation === this.newest) {
      this.newest++;
    }
  }

  // true while this is the newest observation and it was not abandoned.
  isNewest(generation: number): boolean {
    return generation === this.newest;
  }

  // false, and nothing changes, unless this is the newest observation and it was not abandoned.
  publish(generation: number, app: string, nodes: RawNode[], elements: Map<number, AccessibilityElement>,
    componentIds: Map<number, number>, screenBounds: number[]): boolean {
    if (generation !== this.newest) {
      return false;
    }
    this.set(generation, app, nodes, elements, componentIds, screenBounds);
    return true;
  }

  private set(generation: number, app: string, nodes: RawNode[], elements: Map<number, AccessibilityElement>,
    componentIds: Map<number, number>, screenBounds: number[]): void {
    this.generation = generation;
    this.app = app;
    this.nodes = nodes;
    this.elements = elements;
    this.componentIds = componentIds;
    this.screenBounds = screenBounds;
  }

  // The accessibility id of a node, -1 when unknown.
  componentId(id: number): number {
    return this.componentIds.get(id) ?? -1;
  }

  element(id: number): AccessibilityElement | undefined {
    return this.elements.get(id);
  }

  node(id: number): RawNode | undefined {
    for (const n of this.nodes) {
      if (n.id === id) {
        return n;
      }
    }
    return undefined;
  }
}
