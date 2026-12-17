export const ARTIST_CONTACT_EMAIL = "art@playcolorwork.com";

const SUBMISSION_BODY = `Hey Colorwork,

Name to credit:
Link for the credit (portfolio, itch.io, socials):

My artwork is attached as a PNG. (Small grids with flat colors and no anti-aliasing work best.)

By sending this, I confirm that:
- I made this artwork and have the right to share it.
- I still own it. Colorwork gets non-exclusive permission to use it.
- Colorwork may turn it into a color-by-number puzzle, which can mean resizing it and reducing its colors.
- Colorwork may show it in the game and in posts or videos about the game, credited to me with a link.
- I'm sharing it for free and don't expect payment.
- Nothing is published until Colorwork confirms by email, and I can ask for it to be removed at any time.
`;

export const SUBMISSION_HREF = `mailto:${ARTIST_CONTACT_EMAIL}?subject=${encodeURIComponent("Artwork for Colorwork")}&body=${encodeURIComponent(SUBMISSION_BODY)}`;
