import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import { Check, ChevronsUpDown, XIcon } from "lucide-react";
import { DetailedHTMLProps, HTMLAttributes, JSX, ReactNode, Ref, RefAttributes, useEffect, useState } from "react";
import { AddArchetypeProps } from "./AddArchetype";
import { imgSrcToPkmnName, pkmnToImgSrc } from "../sprites/sprites.utils";
import { megaFirst } from "../utils/mega-names";
import { SpriteFromUrl } from "../sprites/SpriteFromUrl";
import { cn } from "@/lib/utils";
import { useLimitlessSprites } from "../sprites/sprites.hooks";
import { useCommandState } from "cmdk";

interface PokemonLabelProps {
  url: string;
}

const PokemonLabel = (props: PokemonLabelProps) => {
  return (
   <div className='flex min-w-0 items-center gap-2'>
      <span className="flex shrink-0"><SpriteFromUrl url={props.url} /></span>
      <span className="min-w-0 whitespace-normal text-left leading-tight">{megaFirst(imgSrcToPkmnName(props.url))}</span>
    </div>
  )
}

const SubItem = (props: JSX.IntrinsicAttributes & Omit<{ children?: ReactNode; } & Omit<Pick<Pick<DetailedHTMLProps<HTMLAttributes<HTMLDivElement>, HTMLDivElement>, "key" | keyof HTMLAttributes<HTMLDivElement>> & { ref?: Ref<HTMLDivElement>; } & { asChild?: boolean; }, "key" | keyof HTMLAttributes<HTMLDivElement> | "asChild">, "onSelect" | "value" | "disabled"> & { disabled?: boolean; onSelect?: (value: string) => void; value?: string; keywords?: string[]; forceMount?: boolean; } & RefAttributes<HTMLDivElement>, "ref"> & RefAttributes<HTMLDivElement>) => {
  const search = useCommandState((state) => state.search)
  if (!search || search.length < 2) return null
  return <CommandItem {...props} />
}

const PkmnEmptyState = () => {
  const search = useCommandState((state) => state.search)

  if (search.length >= 2) {
    return <CommandEmpty>No pokemon found with name "{search}"</CommandEmpty>
  }

  return <CommandEmpty>Start typing a Pokemon name...</CommandEmpty>
}

export const AddLimitlessArchetype = (props: AddArchetypeProps) => {
  const { data: loadedPokemonUrls } = useLimitlessSprites();

  const [selected, setSelected] = useState(props.archetype ? pkmnToImgSrc(props.archetype) : undefined);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    props.archetype && setSelected(pkmnToImgSrc(props.archetype));
  }, [props.archetype]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="min-w-0 justify-between px-2"
          disabled={props.isDisabled}
        >
          <span className="min-w-0 overflow-hidden whitespace-nowrap">
            {selected ? <PokemonLabel url={selected} /> : "Select pokemon..."}
          </span>

          {selected ? (
            <XIcon
              className="ml-0 h-4 w-4 shrink-0 opacity-50 cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                setSelected(undefined);
                props.setArchetype("");
              }}
            />
          ) : (
            <ChevronsUpDown className="ml-0 h-4 w-4 shrink-0 opacity-50" />
          )}
          
        </Button>
      </PopoverTrigger>
      <PopoverContent className="p-0 w-[300px]">
        <Command   filter={(value, search) => {
          // Either order finds a Mega: "mega rayquaza" or "rayquaza mega".
          const name = imgSrcToPkmnName(value);
          const query = search.trim().toLowerCase().replace(/\s+/g, '-');
          return name.includes(query) || megaFirst(name).includes(query) ? 1 : 0
        }}>
          <CommandInput placeholder="Search pokemon..."/>
          <CommandList>
          <PkmnEmptyState />
            <CommandGroup>
              {loadedPokemonUrls?.map((url) => (
                <SubItem
                  key={url}
                  value={url}
                  onSelect={(currentValue) => {
                    setSelected(currentValue === selected ? "" : currentValue);
                    props.setArchetype(currentValue === selected ? "" : imgSrcToPkmnName(currentValue));
                    setOpen(false);
                  }}
                >
                  <Check
                    className={cn(
                      "mr-2 h-4 w-4",
                      selected === url ? "opacity-100" : "opacity-0"
                    )}
                  />
                    <PokemonLabel url={url} />
                </SubItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
}