import { Utilities, Card, PlayerStatus, GameState, Rules } from '../../../common';

export function GetAllSubsets(input: number[]): number[][]
{
  // generates all subsets by:
  // - starting from empty, and
  // - in each iteration taking copies of all elements generated so far and by adding one input element to them

  const result: number[][] = [ [] ];

  for (const element of input)
  {
    const amountOfExisting = result.length;
    for (let i = 0; i < amountOfExisting; i++)
      result.push([...result[i], element]);
  }

  return result;
}

export function FilterToLength(input: number[][], correctLength: number): number[][]
{
  return input.filter((element : number[]) => { return (element.length === correctLength); });
}

function Selector(base: Card[], card: Card, selection: Card): Card[]
{
  const copy = Utilities.CopyCard(card);
  copy.SetWildCardSelection(selection);
  return base.concat(copy);
}

// simple variant: generates hands from given cards by using all possible variations of selections for the wildcards present in cards
export function GetWildCardVariations(cards: Card[]): Card[][]
{
  if (Rules.IsPure(cards))
    return [cards];

  const jokers = cards.filter((c: Card) => { return (c.IsRedJoker() || c.IsBlackJoker()); });
  const twos = cards.filter((c: Card) => { return (c.GetFaceValue() === 2); });
  const normals = cards.filter((c: Card) => { return (!c.IsRedJoker() && !c.IsBlackJoker() && (c.GetFaceValue() !== 2)); });

  if (normals.length === 0)
  {
    // since the input is not pure and has no non-wildcards, it must be a mix of jokers and twos
    const twoOfHearts = Card.CreateFaceUp(40);
    let group: Card[] = twos;
    for (const joker of jokers)
      group = Selector(group, joker, twoOfHearts);

    return [group];
  }

  const allNonWildCards: Card[] = [];
  for (let i = 0; i < 52; i++)
  {
    if (((i % 13) + 1) === 2)
      continue;
    allNonWildCards.push(Card.CreateFaceUp(i));
  }

  let result: Card[][] = [normals];

  for (const two of twos)
    result = result.flatMap((base: Card[]) => { return normals.map((card: Card) => { return Selector(base, two, card); }); });

  for (const joker of jokers)
    result = result.flatMap((base: Card[]) => { return allNonWildCards.map((card: Card) => { return Selector(base, joker, card); }); });

  return result;
}

// get all possible arrays of size n where the values sum to m
function GetSplits(n: number, m: number, current: number[] = []): number[][]
{
  const result: number[][] = [];

  if ((current.length === n) && (m === 0))
    result.push(current);

  if ((current.length >= n) || (m < 0))
    return result;

  for (let i = 0; i <= m; i++)
    result.push(...GetSplits(n, m - i, [...current, i]));

  return result;
}

// given an array of sorted numbers, find the missing numbers between the given numbers
function GetHoles(valuesSorted: number[]): number[]
{
  let holes: number[] = [];
  let current = valuesSorted[0];
  for (let i = 0; i <= valuesSorted.length; i++)
  {
    while (valuesSorted[i] > (current + 1))
    {
      holes.push(current + 1);
      current++;
    }

    current = valuesSorted[i];
  }

  return holes;
}

// optimized variant: like GetWildCardVariations, but generates less combinations that have no chance of becoming useful groups
export function GetPotentiallyUsefulWildCardVariations(cards: Card[]): Card[][]
{
  if (Rules.IsPure(cards))
    return [cards];

  const jokers = cards.filter((c: Card) => { return (c.IsRedJoker() || c.IsBlackJoker()); });
  const twos = cards.filter((c: Card) => { return (c.GetFaceValue() === 2); });
  const normals = cards.filter((c: Card) => { return (!c.IsRedJoker() && !c.IsBlackJoker() && (c.GetFaceValue() !== 2)); });

  if (normals.length === 0)
  {
    // since the input is not pure and has no non-wildcards, it must be a mix of jokers and twos
    const twoOfHearts = Card.CreateFaceUp(40);
    let collectedGroup: Card[] = twos;
    for (const joker of jokers)
      collectedGroup = Selector(collectedGroup, joker, twoOfHearts);

    return [collectedGroup];
  }

  // find values for twos

  // avoid generating all combinations of twos over non-wildcards in the group,
  // instead pick all combinations that have different _amounts_ of twos over specific non-wildcards
  const splits = GetSplits(normals.length, twos.length);

  let result: Card[][] = splits.map((split: number[]) =>
  {
    let collectedGroup: Card[] = normals;
    let counter = 0;

    for (let i = 0; i < split.length; i++)
    {
      for (let j = 0; j < split[i]; j++)
      {
        collectedGroup = Selector(collectedGroup, twos[counter], normals[i]);
        counter++;
      }
    }

    return collectedGroup;
  });

  // find values for jokers

  const suit1 = normals[0].GetSuit() - 1;
  const suit2 = (suit1 + 1) % 4;

  const normalValuesSorted = normals.map((c: Card) => { return Rules.GetComparisonValue(c); }).sort((a, b) => (a - b));
  const normalsMin = normalValuesSorted[0];
  const normalsMax = normalValuesSorted[normalValuesSorted.length - 1];

  const holes = GetHoles(normalValuesSorted);

  const possibleJokerValues: Card[] = [];
  for (let i = 0; i < 52; i++)
  {
    let suit = Math.floor(i / 13);
    let value = (i % 13) + 1;
    if (value === 1)
      value = 14;

    if (value === 2)
      continue;

    // limit values so that they are not too far from the non-wildcards
    if (value < (normalsMin - 2) || value > (normalsMax + 2))
      continue;

    // if there are too many holes between values, jokers cannot "patch" the group together
    if (holes.length > jokers.length)
      continue;

    // if the amount of holes equals the amount of jokers, jokers are needed to "patch" the group
    if ((holes.length === jokers.length) && !holes.includes(value))
      continue;

    // only two suits (one that is the same as any non-wildcard, one that is not the same) are needed for consideration
    if ((suit !== suit1) && (suit !== suit2))
      continue;

    possibleJokerValues.push(Card.CreateFaceUp(i));
  }

  for (const joker of jokers)
    result = result.flatMap((base: Card[]) => { return possibleJokerValues.map((card: Card) => { return Selector(base, joker, card); }); });

  return result;
}

export function GetHighestValueResolvedWildCardVariation(group: Card[])
{
  const variations = GetPotentiallyUsefulWildCardVariations(group);

  let highestValue = 0;
  let highestValueVariation: Card[] = [];

  for (const variation of variations)
  {
    const resolvedCards = Rules.ResolveWildCards(variation);

    if (Rules.IdentifyGroup(resolvedCards) === -1)
      continue;

    const highValue = resolvedCards.length > 0 ? Rules.GetComparisonValue(GetExtremalValueCards(resolvedCards)[1]) : 0;

    if (highestValue < highValue)
    {
      highestValue = highValue;
      highestValueVariation = resolvedCards;
    }
  }

  return highestValueVariation;
}

export function GetValidVariations(group: Card[], existingGroup: Card[]): Card[][]
{
  const allIndexSubsets = GetAllSubsets([...Array(group.length).keys()]);

  const indexSubsetsOfCorrectLength = (existingGroup.length !== 0) ? FilterToLength(allIndexSubsets, existingGroup.length) : allIndexSubsets;

  let result: Card[][] = [];

  for (const indexSubset of indexSubsetsOfCorrectLength)
  {
    const handSubset = indexSubset.map((index: number) => { return group[index]; });

    const variations = GetPotentiallyUsefulWildCardVariations(handSubset);
    for (const variation of variations)
    {
      if (!Rules.IsValidPlay(variation, existingGroup))
        continue;

      result.push(variation);
    }
  }

  return result;
}

export function GetExtremalValueCards(cards: Card[]): [Card, Card]
{
  const minValueCard = cards.reduce(
    (resultCard, card) => { return (Rules.GetComparisonValue(resultCard) < Rules.GetComparisonValue(card)) ? resultCard : card; }, cards[0]);

  const maxValueCard = cards.reduce(
    (resultCard, card) => { return (Rules.GetComparisonValue(resultCard) > Rules.GetComparisonValue(card)) ? resultCard : card; }, cards[0]);

  return [minValueCard, maxValueCard];
}

export function GetPlayerThatPlayedLastGroupIfThePlayerIsNotDone(gameState: GameState): number
{
  if (gameState.playedCards.length === 0)
    return -1;

  const playerWhoPlayedLastGroup = gameState.playedCards[gameState.playedCards.length - 1].player;
  return ((gameState.players[playerWhoPlayedLastGroup].status !== PlayerStatus.Done) ? playerWhoPlayedLastGroup : -1);
}

export function ArePlayersInSameTeam(player1: number, player2: number): boolean
{
  return ((player1 % 2) === (player2 % 2));
}
