import { pieceKindSchema, type Member } from '@trazzo/contracts';
import { useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Icon } from '@/components/icon/icon';
import { Select } from '@/components/select/select';
import type { Filter } from './order';
import styles from './filters.module.css';

type Address = Filter & { view: string };

/** In the address, so it is still there when they come back. */
export function useAddress() {
  const params = useSearchParams();
  const get = (name: keyof Address) => params.get(name) ?? '';
  const address: Address = {
    ...{ view: get('view'), q: get('q') },
    ...{ kind: get('kind'), assignee: get('assignee') },
  };
  const change = (name: keyof Address, value: string) => {
    const next = new URLSearchParams(window.location.search);
    if (value) next.set(name, value);
    else next.delete(name);
    window.history.replaceState(null, '', `?${next}`);
  };
  return [address, change] as const;
}

export function Filters({
  filter,
  onChange,
  members,
}: {
  filter: Filter;
  onChange: (name: keyof Filter, value: string) => void;
  members: Member[];
}) {
  const t = useTranslations();
  return (
    <div role="search" className={styles.filters}>
      <label className={styles.search}>
        <Icon name="search" size={14} />
        <input
          type="search"
          aria-label={t('board.search')}
          placeholder={t('board.search')}
          value={filter.q}
          onChange={(event) => onChange('q', event.target.value)}
        />
      </label>
      <Select
        aria-label={t('piece.fields.kind')}
        value={filter.kind}
        onChange={(event) => onChange('kind', event.target.value)}
      >
        <option value="">{t('board.anyKind')}</option>
        {pieceKindSchema.options.map((kind) => (
          <option key={kind} value={kind}>
            {t(`piece.kind.${kind}`)}
          </option>
        ))}
      </Select>
      <Select
        aria-label={t('piece.fields.assignee')}
        value={filter.assignee}
        onChange={(event) => onChange('assignee', event.target.value)}
      >
        <option value="">{t('board.anyone')}</option>
        {members.map(({ profileId, fullName }) => (
          <option key={profileId} value={profileId}>
            {fullName}
          </option>
        ))}
      </Select>
    </div>
  );
}
