import { Bone, Loading, Repeat } from './loading';
import styles from './loading.module.css';

/** Lists inside the settings have their title above. */
export const RowsLoading = () => (
  <Loading>
    <Rows times={4} />
  </Loading>
);

const Title = () => (
  <div className={styles.stack}>
    <Bone width={14} height={1.75} />
    <Bone width={9} />
  </div>
);

const Rows = ({ times }: { times: number }) => (
  <div className={styles.list}>
    <Repeat times={times}>
      <div className={styles.row}>
        <Bone width={2} height={2} round />
        <div className={styles.stack}>
          <Bone width={15} />
          <Bone width={8} height={0.75} />
        </div>
      </div>
    </Repeat>
  </div>
);

const Field = () => (
  <div className={styles.stack}>
    <Bone width={6} height={0.875} />
    <Bone height={2.125} />
  </div>
);

const Conversation = () => (
  <div className={styles.stack}>
    <Bone width={8} height={1.25} />
    <Bone height={4.75} />
    <Bone width={6} height={2.125} />
  </div>
);

export const HomeLoading = () => (
  <Loading>
    <div className={`${styles.row} ${styles.between}`}>
      <Title />
      <Bone width={8} height={2.125} />
    </div>
    <div className={styles.cards}>
      <Repeat times={3}>
        <Bone height={7} />
        <Bone width={10} />
        <Bone width={7} height={0.75} />
      </Repeat>
    </div>
    <Rows times={3} />
  </Loading>
);

export const ListLoading = () => (
  <Loading>
    <Title />
    <Rows times={6} />
  </Loading>
);

export const FilesLoading = () => (
  <Loading>
    <Title />
    <div className={styles.files}>
      <Repeat times={8}>
        <Bone height={9.5} />
        <Bone width={9} />
        <Bone width={6} height={0.75} />
      </Repeat>
    </div>
  </Loading>
);

export const ProjectLoading = () => (
  <Loading>
    <div className={styles.row}>
      <Bone width={3.375} height={3.375} />
      <Title />
    </div>
    <div className={`${styles.panel} ${styles.cards}`}>
      <Repeat times={3}>
        <Bone width={5} height={0.75} />
        <Bone width={8} height={1.5} />
        <Bone width={10} height={0.75} />
      </Repeat>
    </div>
    <Bone width={18} height={2.125} />
    <div className={styles.board}>
      <Repeat times={4}>
        <Bone width={6} height={1.25} />
        <Bone height={8.5} />
        <Bone height={8.5} />
      </Repeat>
    </div>
  </Loading>
);

export const PieceLoading = () => (
  <Loading>
    <div className={styles.stack}>
      <Bone width={10} />
      <Bone width={7} height={1.25} />
      <Bone width={18} height={1.75} />
    </div>
    <div className={styles.columns}>
      <div className={styles.stack}>
        <Bone width={6} height={1.25} />
        <Bone height={20} />
      </div>
      <Conversation />
    </div>
  </Loading>
);

export const ChatLoading = () => (
  <Loading>
    <div className={styles.stack}>
      <Bone width={10} />
      <Bone width={14} height={1.75} />
    </div>
    <div className={styles.stack}>
      <Bone width={22} height={3} />
      <Bone height={7} />
    </div>
    <Bone height={4.75} />
  </Loading>
);

/** Under the title and the tabs of the settings, which are already there. */
export const FormLoading = () => (
  <Loading>
    <div className={styles.form}>
      <Field />
      <Field />
      <Field />
      <Bone width={8} height={2.125} />
    </div>
  </Loading>
);

export const NewProjectLoading = () => (
  <Loading>
    <Title />
    <div className={styles.form}>
      <Field />
      <Bone height={9} />
      <Bone height={5} />
    </div>
  </Loading>
);

/** These two are next to a page that already says that it loads. */
export const ProjectsLoading = () => (
  <div aria-hidden="true" className={styles.side}>
    <Repeat times={3}>
      <div className={styles.row}>
        <Bone width={1.125} height={1.125} />
        <Bone width={8} height={0.875} />
      </div>
    </Repeat>
  </div>
);

export const AccountLoading = () => (
  <div aria-hidden="true" className={`${styles.side} ${styles.account}`}>
    <div className={styles.row}>
      <Bone width={2} height={2} round />
      <div className={styles.stack}>
        <Bone width={6} height={0.875} />
        <Bone width={8} height={0.75} />
      </div>
    </div>
  </div>
);
