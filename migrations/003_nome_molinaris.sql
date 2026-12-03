-- A barbearia passou a se chamar Molinari's Barber (e o programa de pontos, Molinari's Club).
UPDATE settings SET value = replace(value, 'Rafão Barber', 'Molinari''s Barber') WHERE key = 'shop';
