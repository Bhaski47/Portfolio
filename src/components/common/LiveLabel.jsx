import styles from "../../styles/common/liveLabel.module.scss";

export function LiveDot({ prefix }) {
  return (
    <>
      <span className={styles.liveDot} aria-hidden="true" />
      {prefix && <span className={styles.srOnly}>{prefix}</span>}
    </>
  );
}

export default function LiveLabel({ children, prefix }) {
  return (
    <span className={styles.current}>
      <LiveDot prefix={prefix} />
      <span className={styles.text}>{children}</span>
    </span>
  );
}
