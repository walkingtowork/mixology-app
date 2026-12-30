import { describe, expect, it } from 'vitest';
import { drinkInTitle, isVideoLink, readText, readVideo } from './videoReader';

const video = (title: string) => ({ url: 'https://www.youtube.com/watch?v=HFjhSfW1kR0', title });

const DAIQUIRI = `Here's how to make the perfect Daiquiri the RIGHT way.

Share this video on Twitter
http://clicktotweet.com/eBWUL

-Recipe-
1 1/2 ounces light rum
1 ounce simple syrup
3/4 ounce fresh lime juice
Lime wheel, for garnish

Follow me on Twitter!
http://twitter.com/DereksDrinks

Cheers!

Music: Kevin MacLeod`;

const TWO = `Two winter drinks! Get your bottles: https://example.com

THE STINGER RECIPE 0:56
2 oz. (60 ml) Cognac
1 oz. (30 ml) Crème de Menthe

THE SHERRY FLIP RECIPE 5:06
2 oz. (60 ml) Sherry
1 whole egg

Follow Me:
Instagram: https://www.instagram.com/someone`;

describe('drinkInTitle', () => {
  it.each([
    ['How to Make the PERFECT Daiquiri the RIGHT way!', 'Daiquiri'],
    ['The Last Word | How to Drink', 'The Last Word'],
    ['Paper Plane Cocktail Recipe - Modern Classic', 'Paper Plane'],
    ['🍸 Clover Club 🍸 #shorts', 'Clover Club'],
    ['Espresso Martini: The Best Recipe', 'Espresso Martini'],
    // Real titles
    ['How to Make the Perfect Classic Daiquiri', 'Daiquiri'],
    ['Original Cocktail: Winter Welcome', 'Winter Welcome'],
    ["The Elk's Own - a perfect winter drink", "The Elk's Own"],
    ['5 WINTER COCKTAILS to try this holiday season!', null],
    ['5 Favorite Daiquiris EVERYONE should make', null],
    ['5 Easy Gin Cocktails | Educated Barfly', null],
    ['6 Winter Cocktails', null],
    ['I tried every margarita so you don’t have to', null],
    ['', null],
  ])('%s', (title, name) => {
    expect(drinkInTitle(title)).toBe(name);
  });
});

describe('isVideoLink', () => {
  it.each([
    ['https://www.youtube.com/watch?v=HFjhSfW1kR0', true],
    [' youtu.be/HFjhSfW1kR0?si=x ', true],
    ['https://youtube.com/shorts/HFjhSfW1kR0', true],
    ['https://example.com/watch?v=HFjhSfW1kR0', false],
    ['Daiquiri https://youtu.be/HFjhSfW1kR0', false],
  ])('%s', (text, is) => {
    expect(isVideoLink(text)).toBe(is);
  });
});

describe('readVideo', () => {
  it('reads one drink, named by the title, without the links and thanks around it', () => {
    const drinks = readVideo(video('How to Make the Perfect Daiquiri'), DAIQUIRI);
    expect(drinks).toHaveLength(1);
    expect(drinks[0]).toMatchObject({ name: 'Daiquiri', garnish: 'Lime wheel', notes: '', sourceUrl: video('').url });
    expect(drinks[0].ingredients).toHaveLength(3);
  });

  it("leaves the name blank when neither says it, rather than taking a line that isn't one", () => {
    expect(readVideo(video('This one will warm you up tonight'), DAIQUIRI)[0].name).toBe('');
  });

  it("keeps the description's name when the title has it among other words", () => {
    const [drink] = readVideo(video('Why the Stinger is back this winter'), TWO.split('THE SHERRY')[0]);
    expect(drink.name).toBe('The Stinger');
  });

  it('reads several, each with its own name and the video as source', () => {
    const drinks = readVideo(video('How to make winter drinks'), TWO);
    expect(drinks.map(d => d.name)).toEqual(['The Stinger', 'The Sherry Flip']);
    expect(drinks.every(d => d.sourceUrl === video('').url && !d.notes)).toBe(true);
  });

  it('finds nothing in a description without a recipe', () => {
    expect(readVideo(video('Vlog'), '2 new videos every week!\nInstagram: https://example.com')).toEqual([]);
  });
});

describe('readText', () => {
  it('reads a recipe pasted from elsewhere for a video, however short, with the video as source', () => {
    expect(readText('2 oz gin', video('Vlog'))[0]).toMatchObject({ ingredients: [{ line: '2 oz gin' }], sourceUrl: video('').url });
  });

  it('reads a plain paste as before', () => {
    expect(readText('Gimlet\n2 oz gin\n1 oz lime cordial', null)[0]).toMatchObject({ name: 'Gimlet', sourceUrl: '' });
  });
});
