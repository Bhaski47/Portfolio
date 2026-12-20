import React from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import "../styles/feature/icon.about.scss";

function Icon({ icons, label, link }) {
  return (
    <a
      href={link}
      target="_blank"
      rel="noopener noreferrer"
      className="portfolio-social-link"
      aria-label={label}
    >
      <FontAwesomeIcon
        icon={icons}
        size="3x"
        aria-hidden="true"
      />
    </a>
  );
}

export default Icon;
