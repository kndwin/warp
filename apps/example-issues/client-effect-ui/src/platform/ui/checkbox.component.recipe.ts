import * as Recipe from "@weft/design-system/Recipe"
import { CheckboxParts } from "./checkbox.parts.constant.ts"
import * as Style from "@weft/design-system/Style"
import * as Tokens from "./tokens.ts"

export const CheckboxBaseRecipe = Recipe.make(CheckboxParts)({
  base: {
    root: {
      display: Style.Display.InlineFlex,
      alignItems: Style.Align.Center,
      gap: Tokens.Spacing({ value: 2 }),
      fontFamily: Tokens.Font.Body,
      fontSize: Tokens.Text({ value: 2 }),
      color: Tokens.Gray({ value: 12 })
    },
    box: {
      flexShrink: Style.FlexFactor({ value: 0 }),
      width: Tokens.Size.Check,
      height: Tokens.Size.Check,
      padding: Style.Length.Zero,
      color: Tokens.Accent.Contrast,
      background: Tokens.Gray({ value: 1 }),
      borderWidth: Tokens.Stroke.Border,
      borderStyle: Style.BorderStyle.Solid,
      borderColor: Tokens.Gray({ value: 6 }),
      transitionDuration: Tokens.Motion.Fast,
      states: {
        hover: { borderColor: Tokens.Gray({ value: 11 }) },
        checked: { background: Tokens.Accent({ value: 9 }), borderColor: Tokens.Accent({ value: 9 }) },
        indeterminate: {
          background: Tokens.Accent({ value: 9 }),
          borderColor: Tokens.Accent({ value: 9 })
        },
        disabled: { opacity: Style.Opacity({ value: 0.5 }) }
      }
    },
    indicator: {
      display: Style.Display.None,
      width: Style.Length.Fill,
      height: Style.Length.Fill,
      states: { checked: { display: Style.Display.Block }, indeterminate: { display: Style.Display.Block } }
    }
  }
})
