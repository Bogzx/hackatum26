import { AccessibilityElement } from '@kit.AccessibilityKit';
import { RawNode } from 'blindfold_core';

// The last observed screen: node ids handed to the planner map back to live elements here. Shared by the
// ScreenReader (writes) and the ActionPerformer (reads); ids are valid until the next observe.
export class ScreenCache {
  app: string = '';
  nodes: RawNode[] = [];
  private elements: Map<number, AccessibilityElement> = new Map<number, AccessibilityElement>();
  private componentIds: Map<number, number> = new Map<number, number>();
  screenBounds: number[] = [];

  replace(app: string, nodes: RawNode[], elements: Map<number, AccessibilityElement>,
    componentIds: Map<number, number>, screenBounds: number[]): void {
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
