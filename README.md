# Smfeastsv3

Build an app for use by my choir. The app is readonly for the choir members.  When using the app, I will login, however, no login is required for the choir members. Point my Lovable app at the public Github repo https://github.com/EEAAtech/CNY26 which comprises of multiple folders. Each folder bears the abbreviated name of a hymn. In each folder there are  mp3, m4a, pdf and MusicXML files corresponding to that hymn. 

The app should allow me (when logged in) to create a playlist of a selection of the folders (hymns) from the repo. The list will be named a DateTime (in dd-mm-yy-HHMM format). I should be able to add, edit and delete items from the list. I should be able to assign a user-friendly name to each item in the list. The playlist data too should be stored in the same Github repo as an xml file. I will provide a PAT that the app is to store in its project secrets. I should have the ability to show/hide a playlist from the choir members. Only 1 playlist will be active at a time.

When a choir member (not logged in) visits the app page, they will see the currently active playlist.  The list will be displayed as a list of the User Friendly names that I defined when creating it. In the GitHub folder there are a collection of *.m4a files bearing the same name as their containing Folder Name except for a number at the end of the name.  Each item on displayed list will have button icons with a single number on them corresponding to each of the numbers found in the *.m4a file names.  
When a user clicks a number button (for example, the user clicks button "3" on the "Dox: Great Amen" list item,  corresponding to "GreatAmen3.m4a in the GreatAmen folder), a new page will be displayed as follows:
It will display a rendered music notation side scroller of the Third voice from the MusicXML file. The associated lyrics of the 3rd voice (located just above it) will also be displayed. The page will be shown in landscape mode (because it will be used on a mobile phone).  The user should be able to swipe to scroll the music horizontally.   At the top of the page will be 2 play buttons with a green and blue icon respectively. Clicking the green play button will play the GreatAmen3.x4a file and clicking the blue play button will play the GreatAmen3.mp3 file. If the mp3 file  does not exist, the blue button should not be displayed.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://smfeastsv3.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/137f2ddd-487e-43cf-9fb7-effb6c5d8b57).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
