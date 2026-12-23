import Markdown from 'react-markdown';
import styles from './chat.module.css';

/**
 * What Trazzo IA writes. Without images or links: a text that it read could
 * use them to take something out of the project.
 */
const ALLOWED = [
  ...['p', 'strong', 'em', 'ul', 'ol', 'li', 'blockquote', 'br', 'hr'],
  ...['code', 'pre', 'h1', 'h2', 'h3', 'h4'],
];

export function Formatted({ text }: { text: string }) {
  return (
    <div className={styles.formatted}>
      <Markdown
        allowedElements={ALLOWED}
        unwrapDisallowed
        // The ones of the page go before.
        components={{ h1: 'h3', h2: 'h3', h4: 'h3' }}
      >
        {text}
      </Markdown>
    </div>
  );
}
