import { pieceKindSchema, type Member, type Piece } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import styles from '@/components/dialog/dialog.module.css';
import { Select } from '@/components/select/select';

/** For a new piece, or to change one. Its kind is only chosen at first. */
export function PieceFields({
  piece,
  members,
}: {
  piece?: Piece;
  members: Member[];
}) {
  const t = useTranslations('piece');
  return (
    <div className={styles.fields}>
      <label className={styles.wide}>
        {t('fields.title')}
        <input
          name="title"
          defaultValue={piece?.title}
          required
          pattern=".*\S.*"
          maxLength={200}
          autoComplete="off"
          className={styles.input}
        />
      </label>
      {piece ? (
        <label className={styles.wide}>
          {t('fields.summary')}
          <textarea
            name="summary"
            defaultValue={piece.summary}
            rows={4}
            maxLength={2000}
            className={styles.input}
          />
        </label>
      ) : (
        <label>
          {t('fields.kind')}
          <Select name="kind" defaultValue="brief">
            {pieceKindSchema.options.map((kind) => (
              <option key={kind} value={kind}>
                {t(`kind.${kind}`)}
              </option>
            ))}
          </Select>
        </label>
      )}
      <label>
        {t('fields.assignee')}
        <Select name="assignee" defaultValue={piece?.assignee?.id ?? ''}>
          <option value="">{t('unassigned')}</option>
          {members.map(({ profileId, fullName }) => (
            <option key={profileId} value={profileId}>
              {fullName}
            </option>
          ))}
        </Select>
      </label>
      {piece && (
        <label>
          {t('fields.starts')}
          <input
            name="starts"
            type="date"
            defaultValue={piece.startsOn ?? ''}
            className={styles.input}
          />
        </label>
      )}
      <label>
        {t('fields.due')}
        <input
          name="due"
          type="date"
          defaultValue={piece?.dueOn ?? ''}
          className={styles.input}
        />
      </label>
      <label>
        {t('fields.cost')}
        <input
          name="cost"
          type="number"
          min="0"
          step="0.01"
          inputMode="decimal"
          defaultValue={piece?.cost ? piece.cost.amountMinor / 100 : ''}
          className={styles.input}
        />
      </label>
    </div>
  );
}
