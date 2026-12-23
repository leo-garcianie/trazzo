'use client';

import type { File } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import type { KeyboardEvent, MouseEvent } from 'react';
import { useTarget } from './target';
import styles from './asset.module.css';

export type Pin = { id: string; number: number; x: number; y: number };

/** How far each key takes the point. */
const STEP = 0.02;
const KEYS: Record<string, [number, number]> = {
  ArrowLeft: [-STEP, 0],
  ArrowRight: [STEP, 0],
  ArrowUp: [0, -STEP],
  ArrowDown: [0, STEP],
};
const inside = (part: number) =>
  Math.round(Math.min(1, Math.max(0, part)) * 1000) / 1000;
const place = ({ x, y }: { x: number; y: number }) => ({
  left: `${x * 100}%`,
  top: `${y * 100}%`,
});

/** An image with its comments, where a click chooses where the next one goes. */
export function PointableImage({
  name,
  file,
  src,
  versionId,
  pins,
  canComment,
}: {
  name: string;
  file: File;
  /** Where it is. */
  src: string;
  versionId: string;
  pins: Pin[];
  canComment: boolean;
}) {
  const t = useTranslations('asset');
  const { target, choose } = useTarget();
  const anchor = target?.anchor;
  const chosen =
    anchor?.type === 'point' && anchor.assetVersionId === versionId
      ? anchor
      : null;

  function point(x: number, y: number, ready: boolean) {
    choose({
      anchor: {
        type: 'point',
        assetVersionId: versionId,
        x: inside(x),
        y: inside(y),
      },
      ready,
    });
  }

  function click(event: MouseEvent<HTMLButtonElement>) {
    // The one of the keyboard has no place.
    if (event.detail === 0)
      return point(chosen?.x ?? 0.5, chosen?.y ?? 0.5, true);
    const box = event.currentTarget.getBoundingClientRect();
    point(
      (event.clientX - box.left) / box.width,
      (event.clientY - box.top) / box.height,
      true,
    );
  }

  function move(event: KeyboardEvent) {
    const step = KEYS[event.key];
    if (!step) return;
    event.preventDefault();
    const { x, y } = chosen ?? { x: 0.5, y: 0.5 };
    point(x + step[0], y + step[1], false);
  }

  const { width, height } = file;
  // All of it is seen, without going down the page.
  const size = width && height && `min(100%, ${(75 * width) / height}vh)`;
  return (
    <div className={styles.frame}>
      <div
        className={styles.picture}
        style={size ? { width: size } : undefined}
      >
        {/* Its address lasts a while, and has to be the one of the file. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={src}
          alt={name}
          width={width ?? undefined}
          height={height ?? undefined}
          className={styles.image}
        />
        {canComment && (
          <button
            type="button"
            aria-label={t('point')}
            aria-describedby="point-help"
            onClick={click}
            onKeyDown={move}
            className={styles.surface}
          />
        )}
        {pins.map(({ id, number, x, y }) => (
          <a
            key={id}
            id={`pin-${id}`}
            href={`#thread-${id}`}
            aria-label={t('pin', { number })}
            className={styles.pin}
            style={place({ x, y })}
          >
            {number}
          </a>
        ))}
        {chosen && <span className={styles.chosen} style={place(chosen)} />}
      </div>
    </div>
  );
}
