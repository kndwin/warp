import * as Web from "@weft/engine-html-css/Web"
import * as Recipe from "@weft/design-system/Recipe"
import * as Tokens from "./tokens.ts"
import { MenuBaseRecipe } from "./menu.component.recipe.ts"

export const MenuWebRecipe = Recipe.makeOverride(
  MenuBaseRecipe,
  Web.Target
)({
  base: {
    popup: {
      boxSizing: Web.BoxSizing.BorderBox,
      borderRadius: Tokens.Radius.Control,
      boxShadow: Tokens.Shadow.Overlay,
      outlineStyle: Web.OutlineStyle.None,
      transformOrigin: Web.Var({ name: "transform-origin" }),
      transitionProperty: Web.TransitionProperty({ value: ["opacity", "transform"] }),
      states: { starting: { transform: Web.Scale({ value: 0.96 }) }, ending: { transform: Web.Scale({ value: 0.96 }) } }
    },
    item: {
      borderRadius: Tokens.Radius.Control,
      cursor: Web.Cursor.Pointer,
      outlineStyle: Web.OutlineStyle.None,
      userSelect: Web.UserSelect.None,
      states: { disabled: { cursor: Web.Cursor.NotAllowed } }
    }
  }
})
