<?php
require_once __DIR__ . '/auth.php';
brewery_admin_require_login();

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
    header('Allow: POST');
    http_response_code(405);
    exit('Method not allowed.');
}

brewery_admin_require_valid_csrf();

$idValue = (string)($_POST['id'] ?? '');
$direction = (string)($_POST['direction'] ?? '');
if (!ctype_digit($idValue) || !in_array($direction, ['up', 'down'], true)) {
    http_response_code(400);
    exit('Invalid reorder request.');
}
$id = (int)$idValue;

$dataFile = __DIR__ . '/../live-data/data/beers.json';
$handle = @fopen($dataFile, 'r+');
if ($handle === false) {
    http_response_code(500);
    exit('Unable to open ale data. Check write permissions for live-data/data.');
}

$error = null;
if (!flock($handle, LOCK_EX)) {
    $error = 'Unable to lock ale data.';
} else {
    rewind($handle);
    $contents = stream_get_contents($handle);
    $beers = $contents === false ? null : json_decode($contents, true);

    if (!is_array($beers) || trim((string)$contents) === '' || json_last_error() !== JSON_ERROR_NONE) {
        $error = 'Ale data is invalid and was not changed.';
    } elseif (!isset($beers[$id]) || !is_array($beers[$id])) {
        http_response_code(400);
        $error = 'The selected ale could not be found.';
    } elseif (strtolower((string)($beers[$id]['status'] ?? 'On Tap')) === 'off tap') {
        http_response_code(400);
        $error = 'Off-tap ales cannot be reordered.';
    } else {
        $visibleIndices = [];
        foreach ($beers as $beerIndex => $beer) {
            if (is_array($beer) && strtolower((string)($beer['status'] ?? 'On Tap')) !== 'off tap') {
                $visibleIndices[] = (int)$beerIndex;
            }
        }

        $position = array_search($id, $visibleIndices, true);
        $targetPosition = $position === false
            ? null
            : $position + ($direction === 'up' ? -1 : 1);

        if ($position === false) {
            http_response_code(400);
            $error = 'The selected ale is not visible on the public guide.';
        } elseif ($targetPosition >= 0 && $targetPosition < count($visibleIndices)) {
            $targetIndex = $visibleIndices[$targetPosition];
            $temporary = $beers[$id];
            $beers[$id] = $beers[$targetIndex];
            $beers[$targetIndex] = $temporary;

            $json = json_encode(array_values($beers), JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
            if ($json === false || !rewind($handle) || !ftruncate($handle, 0)) {
                $error = 'Unable to prepare the updated ale order.';
            } else {
                $payload = $json . PHP_EOL;
                $written = 0;
                $payloadLength = strlen($payload);
                while ($written < $payloadLength) {
                    $result = fwrite($handle, substr($payload, $written));
                    if ($result === false || $result === 0) {
                        break;
                    }
                    $written += $result;
                }

                if ($written !== $payloadLength || !fflush($handle)) {
                    $error = 'Unable to save the updated ale order.';
                }
            }
        }
    }

    flock($handle, LOCK_UN);
}
fclose($handle);

if ($error !== null) {
    if (http_response_code() < 400) {
        http_response_code(500);
    }
    exit($error);
}

header('Location: index.php#ales');
exit;
