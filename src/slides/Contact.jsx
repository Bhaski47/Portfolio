import React, { useRef, useState } from "react";
import styles from "../styles/contact.module.scss";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faLinkedin,
  faGithub,
  faInstagram,
} from "@fortawesome/free-brands-svg-icons";
import { faArrowRight, faArrowUpRightFromSquare } from "@fortawesome/free-solid-svg-icons";
import { motion, useReducedMotion, useScroll, useTransform } from "framer-motion";

function Contact() {
  const pending = useRef(false);
  const section = useRef(null);
  const reducedMotion = useReducedMotion();
  const { scrollYProgress } = useScroll({
    target: section,
    offset: ["start end", "end end"],
  });
  const artworkY = useTransform(scrollYProgress, [0, 1], [18, 0]);
  const glowOpacity = useTransform(scrollYProgress, [0, 0.35, 0.65, 0.85, 1], [0, 0.04, 0.25, 0.55, 0.68]);
  const [submission, setSubmission] = useState("idle");
  const isSending = submission === "sending";

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (pending.current) return;

    const form = event.currentTarget;
    for (const field of [form.elements.namedItem("name"), form.elements.message]) {
      if (!field.value.trim()) {
        setSubmission(field.name);
        field.focus();
        return;
      }
    }

    pending.current = true;
    let timer;
    let expired = false;
    setSubmission("sending");

    try {
      const delivery = import("@emailjs/browser").then(({ default: emailjs }) => {
        if (expired) return null;
        return emailjs.sendForm(
          "service_wxxf8mp",
          "template_gpwkjgg",
          form,
          { publicKey: "VIRS1rj76r-bg3fAo" }
        );
      });
      // The SDK cannot cancel an in-flight request. Never retry automatically.
      const timeout = new Promise(resolve => {
        timer = window.setTimeout(() => resolve(null), 30000);
      });
      if (await Promise.race([delivery, timeout]) === null) {
        expired = true;
        setSubmission("unknown");
        return;
      }
      form.reset();
      setSubmission("sent");
    } catch {
      setSubmission("failed");
    } finally {
      window.clearTimeout(timer);
      pending.current = false;
    }
  };

  const icons = [
    {
      label: "LinkedIn",
      icon: faLinkedin,
      link: "https://www.linkedin.com/in/bhaskarg2003",
    },
    {
      label: "GitHub",
      icon: faGithub,
      link: "https://github.com/Bhaski47",
    },
    {
      label: "Instagram",
      icon: faInstagram,
      link: "https://instagram.com/bhaskarg2003",
    },
  ];

  return (
    <section ref={section} id="contact" className={styles.body} aria-labelledby="contact-title">
      <div className={styles.backdrop} aria-hidden="true">
        <motion.div className={styles.artwork} style={reducedMotion ? undefined : { y: artworkY }} />
        <motion.div className={styles.coreGlow} style={reducedMotion ? undefined : { opacity: glowOpacity }} />
      </div>
      <div className={styles.container}>
        <div className={styles.details}>
          <h2 id="contact-title">Let’s talk.</h2>
          <address className={styles.address}>
            <span>Bhaskar G</span>
            <a className={styles.email} href="mailto:bhaskarg2003@gmail.com">
              <span>bhaskarg2003@gmail.com</span>
              <FontAwesomeIcon icon={faArrowUpRightFromSquare} aria-hidden="true" />
            </a>
            <a href="tel:+917904610528">+91 7904610528</a>
          </address>
          <ul className={styles.socials} aria-label="Social profiles">
            {icons.map(({ label, icon, link }) => (
              <li key={label}>
                <a href={link} target="_blank" rel="noopener noreferrer">
                  <FontAwesomeIcon icon={icon} aria-hidden="true" />
                  <span>{label}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>

        <form className={styles.form} onSubmit={handleSubmit} aria-labelledby="contact-form-title"
          onInput={() => {
            if (!pending.current) setSubmission("idle");
          }}>
          <h3 id="contact-form-title">Send a message</h3>
          <div className={styles.identity}>
            <label className={styles.field}>
              Name
              <input type="text" name="name" aria-invalid={submission === "name"} aria-describedby="contact-status" autoComplete="name" readOnly={isSending} required />
            </label>
            <label className={styles.field}>
              Email
              <input type="email" name="email" autoComplete="email" readOnly={isSending} required />
            </label>
          </div>
          <label className={styles.field}>
            Message
            <textarea name="message" aria-invalid={submission === "message"} aria-describedby="contact-status" rows={4} readOnly={isSending} required />
          </label>
          <div className={styles.actions}>
            <button type="submit" className={styles.button} disabled={isSending}>
              <span>{isSending ? "Sending…" : "Send message"}</span>
              <FontAwesomeIcon icon={faArrowRight} aria-hidden="true" />
            </button>
            <p id="contact-status" className={styles.status} role="status" data-state={submission}>
              {submission === "name" && "Please enter your name."}
              {submission === "message" && "Please write a message."}
              {isSending && "Sending your message…"}
              {submission === "unknown" && "Delivery unconfirmed. Your message may still arrive."}
              {submission === "sent" && "Message sent."}
              {submission === "failed" && "Couldn’t send your message. Try again."}
            </p>
          </div>
        </form>
      </div>
    </section>
  );
}

export default Contact;
