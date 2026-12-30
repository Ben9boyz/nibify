// The other thread the covers are blurred and toned on for the room (grade.worker.ts).
import { asideThread } from './aside';
import { gradedHere, type Blur, type Both } from './grade';
import GradeWorker from './grade.worker?worker&inline';

const thread = asideThread<{ cover: ImageBitmap; how: Blur }, Both>(() => new GradeWorker());
/** for the report */
export const gradedWhere = (): string => thread.where();

/** A loaded cover, blurred and toned for both rooms: on that thread, or here where it can't be. Null where neither can. */
export async function graded(img: HTMLImageElement, how: Blur): Promise<Both | null> {
  const cover = typeof createImageBitmap === 'function' ? await createImageBitmap(img).catch(() => null) : null;
  return (cover && (await thread.ask({ cover, how }, [cover]))) ?? gradedHere(img, how);
}
