"""Reading a YouTube video's title and description, to import the recipes written in it.

The browser can't ask YouTube itself without giving the API key away, so this does. It only
passes the words on: finding the recipes in them is the frontend's job (recipes/recipeReader.ts),
and nothing is stored here, since YouTube's terms limit keeping its API's data.

The address someone pastes is never fetched. Only the video's id is taken from it, and the one
address this calls is YouTube's API.
"""
import json
import logging
import re
from http.client import HTTPException
from urllib.error import HTTPError
from urllib.parse import parse_qs, urlencode, urlsplit
from urllib.request import Request, urlopen

from django.conf import settings
from rest_framework import exceptions, serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from backend.throttling import SignedInUserThrottle, VideoLinkThrottle

logger = logging.getLogger(__name__)

API_URL = 'https://www.googleapis.com/youtube/v3/videos'
TIMEOUT_SECONDS = 8
HOSTS = {'youtube.com', 'www.youtube.com', 'm.youtube.com', 'music.youtube.com', 'www.youtube-nocookie.com'}
# youtube.com/shorts/<id>, and the other addresses with the id in the path
ID_FOLDERS = {'shorts', 'live', 'embed', 'v'}
VIDEO_ID = re.compile(r'[A-Za-z0-9_-]{11}')


class VideoUnavailable(exceptions.APIException):
    """We couldn't ask YouTube, or it wouldn't answer: nothing the person did."""
    status_code = status.HTTP_503_SERVICE_UNAVAILABLE
    default_detail = "YouTube isn't answering right now. Try again in a minute."


def video_id(link):
    """The id in a link to a YouTube video, or None if it isn't one."""
    link = link.strip()
    try:
        parts = urlsplit(link if '://' in link else f'https://{link}')
        host = (parts.hostname or '').lower()
    except ValueError:
        return None
    if parts.scheme not in ('http', 'https'):
        return None
    folders = [f for f in parts.path.split('/') if f]
    found = ''
    if host == 'youtu.be' and folders:
        found = folders[0]
    elif host in HOSTS and folders == ['watch']:
        found = parse_qs(parts.query).get('v', [''])[0]
    elif host in HOSTS and len(folders) > 1 and folders[0] in ID_FOLDERS:
        found = folders[1]
    return found if VIDEO_ID.fullmatch(found) else None


def fetch_video(id):
    """The video's title and description, or None if YouTube has no such public video."""
    if not settings.YOUTUBE_API_KEY:
        raise VideoUnavailable("Reading video links isn't set up yet.")
    request = Request(
        f'{API_URL}?{urlencode({"part": "snippet", "id": id})}',
        # In a header, not the address, so the key never ends up in a log.
        headers={'X-goog-api-key': settings.YOUTUBE_API_KEY},
    )
    try:
        with urlopen(request, timeout=TIMEOUT_SECONDS) as response:
            items = json.load(response).get('items', [])
    except HTTPError as error:
        # A wrong key (400), the API not switched on or the day's quota used up (403)
        with error:
            logger.error('YouTube refused a video lookup: %s %s', error.code, error.read(600).decode(errors='replace'))
        # Trying again soon wouldn't help with any of those.
        raise VideoUnavailable("YouTube links aren't working right now. You can paste the recipe instead.")
    except (OSError, HTTPException, ValueError) as error:
        logger.warning('YouTube lookup failed: %r', error)
        raise VideoUnavailable()
    if not items:
        return None
    snippet = items[0]['snippet']
    return {'title': snippet['title'], 'description': snippet['description']}


class LinkSerializer(serializers.Serializer):
    url = serializers.CharField(max_length=2000)


class VideoLinkView(APIView):
    """POST {url}: the title and description of a YouTube video, and its plain address."""
    throttle_classes = [SignedInUserThrottle, VideoLinkThrottle]

    def post(self, request):
        serializer = LinkSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        id = video_id(serializer.validated_data['url'])
        if not id:
            raise exceptions.ParseError("That isn't a link to a YouTube video.")
        video = fetch_video(id)
        if not video:
            raise exceptions.NotFound("Couldn't find that video. It may be private or deleted.")
        # Without the playlist, time and tracking a copied link often carries
        return Response({'url': f'https://www.youtube.com/watch?v={id}', **video})
