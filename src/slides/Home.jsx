import React from "react";
import styles from "../styles/home.module.scss";
import Parallax from "../components/feature/Parallax";
import { useInView } from "framer-motion";
import {
  faLinkedin,
  faGithub,
  faInstagram,
} from "@fortawesome/free-brands-svg-icons";
import Icon from "../utils/Icon";
import mouse from "../assets/img/icons/mouse.png";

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

function Home() {
  const home = React.useRef(null);
  const visible = useInView(home);
  return (
    <section ref={home} data-visible={visible} id="home" className={styles.main}>
      <div className={styles.container}>
        <div className={styles.box}>
          <h2>Hello There 👋</h2>
          <br />
          <h2>I am</h2>
          <br />
          <h1>Bhaskar G</h1>
          {icons.map(({ icon, label, link }) => (
            <Icon key={label} icons={icon} label={label} link={link} />
          ))}
          <br />
          <a className={styles.scrollCue} href="#about" aria-label="Scroll to About">
            <img src={mouse} alt="" />
          </a>
        </div>
      </div>
      <Parallax />
    </section>
  );
}

export default Home;
