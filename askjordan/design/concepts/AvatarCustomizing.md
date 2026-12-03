# AvatarCustomizing

## Purpose

Allow a user to customize their avatar by equipping only items that have been granted to them.

## Principle

When an item is granted to a user, they can equip it in a slot and later retrieve what they are wearing. Only one item can be equipped in a slot at a time. Equipping another item in the same slot replaces the item already there. An item that has not been granted cannot be equipped.

Completing a progressive exploration grants that story's activity. The activity identifier is the item. Granting an activity the user already holds returns the same item.

## Types

```types
external User
  The account Authenticating returned.

opaque Item
  An activity identifier supplied by the caller. Completing a progressive exploration grants that activity.

Slot is HEAD or BODY
  Where one granted item can be worn.

opaque WornSet
  The items a user is wearing, each with its slot. Empty when the user holds items but wears none.

opaque HoldingSet
  The item identifiers a user holds. Empty when nothing has been granted.
```

## State

```state
a set of Holdings with
  a user User
  an item Item

a set of Worn with
  a user User
  a slot Slot
  an item Item

Rule: a user holds a given item at most once, wears at most one item in a slot, and wears an item in at most one slot.
```

## Actions

```actions
grant (user: User, item: Item) : returns (user: User, item: Item)
  where user already holds item
  then
    refuses ALREADY_HOLDS "That item has already been granted."
  where user does not hold item
  then
    record that user holds item
    returns user, item

equip (user: User, item: Item, slot: Slot) : returns (user: User, slot: Slot, item: Item)
  where slot is not HEAD or BODY
  then
    refuses INVALID_SLOT "An item can be worn only on the head or the body."
  where user does not hold item
  then
    refuses NOT_HOLDING "That item has not been granted."
  where user holds item and slot is HEAD or BODY
  then
    remove item from any other slot
    make item the one worn in slot, replacing whatever item was already worn there
    returns user, slot, item

clear (user: User, slot: Slot) : returns (user: User, slot: Slot)
  where slot is not HEAD or BODY
  then
    refuses INVALID_SLOT "An item can be worn only on the head or the body."
  where user is not wearing an item in slot
  then
    refuses NOT_WEARING "Nothing is worn in that slot."
  where user is wearing an item in slot
  then
    remove it from slot
    returns user, slot

listHoldings (user: User) : returns (holdings: HoldingSet)
  where user has no holdings
  then
    returns holdings
  where user has any holdings
  then
    returns holdings

getEquipped (user: User) : returns (worn: WornSet)
  where user has no holdings
  then
    refuses NO_HOLDINGS "Nothing has been granted, so there is nothing to wear."
  where user has any holdings
  then
    returns worn
```

## Queries

```queries
```

## Face

The avatar on the map and on Your avatar is a companion wearing one top, one pair of glasses, one hat, and one prop. The companions are Human, Explorer Fox, Buddy Bot, and Wise Owl. Fox and owl clothing replaces that companion's body. Headphones follow the shape of the chosen head.

A few pieces are wearable before any exploration is completed: the sports jersey, cozy sweater, sporty cap, explorer hat, cozy beanie, basketball, and fountain pen. Finishing an activity unlocks its piece: Sports Photography unlocks the camera, Filmmaking the clapperboard, Creative Writing the reading glasses, Robotics the visor goggles, and Music Production the headphones. Sports Commentary, Game Design, and Sports Analytics use the same cap, explorer hat, and jersey that are already wearable.

One piece is worn in each slot. The companion and the equipped pieces are saved in the browser for that account. `equip` and `clear` still record one held item on HEAD or BODY. Deleting the account removes the stored holdings and the worn slots.
