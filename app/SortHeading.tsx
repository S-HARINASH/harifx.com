import type {Sort} from "./grouping"
import {ArrowDown,ArrowUp,ArrowUpDown} from "lucide-react"
export function SortHeading({name,id=name,sort,set,numeric=false}:{name:string,id?:string,sort:Sort,set:(s:Sort)=>void,numeric?:boolean}){
 const active=sort.key===id
 const Icon=!active?ArrowUpDown:sort.desc?ArrowDown:ArrowUp
 const desc=active?!sort.desc:numeric
 return <th aria-sort={active?(sort.desc?"descending":"ascending"):"none"}><button className="sort13" type="button" title={"Sort "+name+" "+(desc?"descending":"ascending")} onClick={()=>set({key:id,desc})}>{name}<Icon aria-hidden="true"/></button></th>
}
