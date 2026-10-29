import React from "react";
import Parser from "html-react-parser";
import type { BlockComponentProps } from "../types";

const Code: React.FC<BlockComponentProps> = ({ innerHTML }) => {
  return <code>{Parser(innerHTML)}</code>;
};

export default Code;
