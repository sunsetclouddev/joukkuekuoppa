import { RoundPhase, MatchPhase, GetPlayerIDForPosition, GameState, GameSettings } from '../../../common';

import * as Actions from '../Actions';

import { AIBase } from './AIBase';
import { AIBot } from './AIBot';
import { AIKM2000 } from './AIKM2000';

const AIPrograms: AIBase[] = [new AIBot(), new AIKM2000()];

export function GetAIProgramNames(): string[]
{
  return AIPrograms.map((aiProgram: AIBase) => { return aiProgram.GetName(); });
}

function GetAIProgram(name: string): AIBase | undefined
{
  return AIPrograms.find((aiProgram: AIBase) => { return (aiProgram.GetName() === name); });
}

function GetPlayerIDForPositionFromPlacements(position: number, gameState: GameState): number
{
  return (gameState.placements.length > 0) ? GetPlayerIDForPosition(gameState.placements[gameState.placements.length - 1], position) : -1;
}

// "sleep" ideas from: https://stackoverflow.com/questions/37764665/how-to-implement-sleep-function-in-typescript
function sleep(milliseconds: number): Promise<void>
{
  return new Promise(resolve => setTimeout(resolve, milliseconds));
}

// additional delay to allow humans to comprehend what's going on
async function DelayAction(gameState: GameState): Promise<boolean>
{
  await sleep(5000);
  return (gameState.matchPhase === MatchPhase.Ongoing);
}

async function GiveHighOrAny(gameState: GameState, gameSettings: GameSettings): Promise<boolean>
{
  if (gameState.handoverCard1.IsSpecified() && gameState.handoverCard2.IsSpecified())
    return false;

  const isPhase1 = (gameState.roundPhase === RoundPhase.HandoverPhase1Give);
  const position1 = isPhase1 ? 4 : 0;
  const position2 = isPhase1 ? 5 : 1;
  const position = (!gameState.handoverCard1.IsSpecified()) ? position1 : position2;
  const giveHigh = isPhase1;

  const playerID = GetPlayerIDForPositionFromPlacements(position, gameState);
  const playerGameState = Actions.GetGameState(gameState, gameSettings, playerID);

  const aiProgram = GetAIProgram(gameSettings.GetPlayerAIProgramName(playerID));
  if (!aiProgram)
    return false;

  const card = giveHigh ? aiProgram.GiveHighestCardAway(playerID, playerGameState) : aiProgram.GiveAnyCardAway(playerID, playerGameState);

  if (!await DelayAction(gameState))
    return false;

  Actions.GiveHandoverCard(gameState, playerID, card);
  return true;
}

async function Receive(gameState: GameState, gameSettings: GameSettings): Promise<boolean>
{
  if (!gameState.handoverCard1.IsSpecified() || !gameState.handoverCard2.IsSpecified())
    return false;

  const isPhase1 = (gameState.roundPhase === RoundPhase.HandoverPhase1Receive);
  const position = isPhase1 ? 0 : 4;

  const playerID = GetPlayerIDForPositionFromPlacements(position, gameState);
  const playerGameState = Actions.GetGameState(gameState, gameSettings, playerID);

  const aiProgram = GetAIProgram(gameSettings.GetPlayerAIProgramName(playerID));
  if (!aiProgram)
    return false;

  const isFirstCard = aiProgram.ReceiveCard(playerID, playerGameState);

  if (!await DelayAction(gameState))
    return false;

  Actions.ReceiveHandoverCard(gameState, playerID, isFirstCard);
  return true;
}

async function Deal(gameState: GameState, gameSettings: GameSettings): Promise<boolean>
{
  const playerID = gameState.turn;
  if (playerID !== gameState.dealer)
    return false;

  // although the program is not needed to deal cards, its existence is checked to confirm that the player is an AI player
  const aiProgram = GetAIProgram(gameSettings.GetPlayerAIProgramName(playerID));
  if (!aiProgram)
    return false;

  if (!await DelayAction(gameState))
    return false;

  Actions.DealCards(gameState, playerID);
  return true;
}

async function PlayOrPass(gameState: GameState, gameSettings: GameSettings): Promise<boolean>
{
  const playerID = gameState.turn;
  const playerGameState = Actions.GetGameState(gameState, gameSettings, playerID);

  const aiProgram = GetAIProgram(gameSettings.GetPlayerAIProgramName(playerID));
  if (!aiProgram)
    return false;

  const groupToPlay = aiProgram.GetGroupToPlay(playerID, playerGameState);

  if (groupToPlay.length !== 0)
  {
    Actions.PlayCards(gameState, playerID, groupToPlay);
    return true;
  }

  Actions.PassTurn(gameState, playerID);
  return true;
}

async function RunAIHelper(gameState: GameState, gameSettings: GameSettings): Promise<void>
{
  if (gameState.matchPhase !== MatchPhase.Ongoing)
    return;

  // "handover give" phase AI action
  if ((gameState.roundPhase === RoundPhase.HandoverPhase1Give) || (gameState.roundPhase === RoundPhase.HandoverPhase2Give))
  {
    await GiveHighOrAny(gameState, gameSettings);
    return;
  }

  // "handover receive" phase AI action
  if ((gameState.roundPhase === RoundPhase.HandoverPhase1Receive) || (gameState.roundPhase === RoundPhase.HandoverPhase2Receive))
  {
    await Receive(gameState, gameSettings);
    return;
  }

  // dealer AI action
  if ((gameState.roundPhase === RoundPhase.Initial) || (gameState.roundPhase === RoundPhase.Finished))
  {
    await Deal(gameState, gameSettings);
    return;
  }

  // normal play AI action: play a group or pass
  await PlayOrPass(gameState, gameSettings);
}

let runningAI = false;
export async function RunAI(gameState: GameState, gameSettings: GameSettings): Promise<void>
{
  if (runningAI)
    return;

  runningAI = true;

  await RunAIHelper(gameState, gameSettings);

  runningAI = false;
}
