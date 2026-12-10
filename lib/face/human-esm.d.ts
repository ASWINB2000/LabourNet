// The browser build of Human (the package root resolves to the Node build during SSR bundling, which needs
// tfjs-node). Same types as the package root.
declare module "@vladmandic/human/dist/human.esm" {
  import { Human } from "@vladmandic/human";
  export { Human };
  export default Human;
}
