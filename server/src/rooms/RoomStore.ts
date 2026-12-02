import type { Game } from '../engine';

/**
 * Persistence boundary for game state. The interface is async on purpose:
 * swapping `MemoryRoomStore` for a Redis implementation (JSON per key,
 * `room:{code}`) needs no changes in the socket layer.
 */
export interface RoomStore {
  get(code: string): Promise<Game | undefined>;
  set(game: Game): Promise<void>;
  delete(code: string): Promise<void>;
  has(code: string): Promise<boolean>;
  count(): Promise<number>;
}

export class MemoryRoomStore implements RoomStore {
  private rooms = new Map<string, Game>();

  async get(code: string) {
    return this.rooms.get(code);
  }
  async set(game: Game) {
    this.rooms.set(game.code, game);
  }
  async delete(code: string) {
    this.rooms.delete(code);
  }
  async has(code: string) {
    return this.rooms.has(code);
  }
  async count() {
    return this.rooms.size;
  }
}
