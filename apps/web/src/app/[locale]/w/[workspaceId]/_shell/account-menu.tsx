import { getLocale, getTranslations } from 'next-intl/server';
import { Avatar } from '@/components/avatar/avatar';
import { Icon } from '@/components/icon/icon';
import { LanguageSelect } from '@/components/language-select/language-select';
import { leave, saveLanguage } from '@/server/actions';
import { getWorkspace } from '@/server/api';
import { env } from '@/server/env';
import { WorkspaceList } from './workspace-list';
import styles from './account-menu.module.css';

/** Opens and closes by itself: the browser does it, with `popover`. */
export async function AccountMenu({ workspaceId }: { workspaceId: string }) {
  const t = await getTranslations();
  const { profile, workspace, workspaces } = await getWorkspace(workspaceId);
  return (
    <div className={styles.account}>
      <button type="button" popoverTarget="account" className={styles.button}>
        <span className="visually-hidden">{t('workspace.account')}</span>
        <Avatar id={profile.id} name={profile.fullName} />
        <span className={styles.text}>
          <span className={styles.person}>{profile.fullName}</span>
          <span className={styles.workspace}>{workspace.name}</span>
        </span>
        <Icon name="chevrons" />
      </button>
      <div
        id="account"
        popover="auto"
        role="group"
        aria-label={t('workspace.account')}
        className={styles.menu}
      >
        <WorkspaceList workspaces={workspaces} current={workspaceId} />
        <LanguageSelect
          label={t('language.label')}
          current={await getLocale()}
          save={saveLanguage}
        />
        {!env().DEMO_ONLY && (
          <form action={leave}>
            <button type="submit" className={styles.leave}>
              <Icon name="leave" />
              {t('workspace.leave')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
