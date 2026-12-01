import { Button } from "./button.ts"
import { getRecipeClasses } from "@weft/engine-html-css/Classes"
import { Menu as KitMenu } from "@effect/ui-kit/Menu"
import type { Html } from "@effect/ui/html"
import type { Child, Input } from "@effect/ui/View"
import { Html as H } from "@effect/ui/html"
import { Array, Match } from "effect"
import { MenuWebRecipe } from "./menu.component.recipe.web.ts"
import type { MenuItem } from "./menu.schema.ts"

export const Menu = <Msg>(
  h: Html.H<Msg>,
  options: {
    readonly open: boolean
    readonly onOpenChange: (event: { readonly open: boolean }) => NoInfer<Msg> | undefined
    readonly onPick: (event: { readonly value: string }) => NoInfer<Msg> | undefined
    readonly trigger: string | ReadonlyArray<Input<Msg, unknown>>
    readonly icon?: ((value: string) => Input<Msg, unknown>) | undefined
    readonly items: ReadonlyArray<MenuItem | "separator">
    readonly size?: "1" | "2" | undefined
    readonly key?: string | undefined
  }
): Child<Msg> => {
  const classes = getRecipeClasses({ recipe: MenuWebRecipe, props: {} })
  const items = Array.filter(options.items, (entry): entry is MenuItem => entry !== "separator")
  return KitMenu(h, {
    ...Match.value(options.key).pipe(
      Match.when(undefined, () => ({})),
      Match.orElse((key) => ({ key }))
    ),
    props: {
      open: options.open,
      items: items.map(({ value, label, disabled }) => ({ value, label, disabled })),
      sideOffset: 4,
      align: "start"
    },
    onEmit: {
      RequestedOpen: () => options.onOpenChange({ open: true }),
      RequestedClose: () => options.onOpenChange({ open: false }),
      Picked: ({ value }) => options.onPick({ value }),
      Highlighted: () => undefined,
      RequestedQuery: () => undefined,
      Settled: () => undefined
    },
    view: (menu) =>
      h.span.children(
        Button(h, {
          element: menu.trigger({ element: h.button }),
          size: options.size,
          children: [
            ...Match.value(options.trigger).pipe(
              Match.when(Match.string, (text) => [text]),
              Match.orElse((inputs) => inputs)
            ),
            " ▾"
          ]
        }),
        menu.positioner(h.div.class(classes.positioner)).children(
          menu.popup(h.div.class(classes.popup)).children(
            ...options.items.map((entry, index) =>
              Match.value(entry).pipe(
                Match.when("separator", () => menu.separator(h.div.class(classes.separator).key(`separator-${index}`))),
                Match.orElse(({ value, label, danger }) =>
                  menu
                    .item({
                      element: h.div.class(H.classNames(classes.item, danger === true && classes.dangerItem)),
                      value
                    })
                    .children(
                      ...Match.value(options.icon).pipe(
                        Match.when(undefined, () => []),
                        Match.orElse((icon) => [icon(value)])
                      ),
                      label
                    )
                )
              )
            )
          )
        )
      )
  }) as Child<Msg>
}
